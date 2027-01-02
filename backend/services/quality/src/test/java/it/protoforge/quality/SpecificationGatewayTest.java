package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.grpc.ManagedChannel;
import io.grpc.StatusRuntimeException;
import io.grpc.netty.NettyChannelBuilder;
import io.netty.bootstrap.ServerBootstrap;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelInitializer;
import io.netty.channel.SimpleChannelInboundHandler;
import io.netty.channel.nio.NioEventLoopGroup;
import io.netty.channel.socket.SocketChannel;
import io.netty.channel.socket.nio.NioServerSocketChannel;
import io.netty.handler.codec.http2.DefaultHttp2ResetFrame;
import io.netty.handler.codec.http2.Http2Error;
import io.netty.handler.codec.http2.Http2FrameCodecBuilder;
import io.netty.handler.codec.http2.Http2HeadersFrame;
import io.netty.handler.codec.http2.Http2StreamFrame;
import it.protoforge.quality.application.SpecificationGateway.Cause;
import it.protoforge.quality.application.SpecificationGateway.SpecificationUnavailable;
import it.protoforge.quality.infrastructure.production.GrpcSpecificationGateway;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.ssl.SslAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.grpc.client.autoconfigure.GrpcClientAutoConfiguration;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.grpc.client.ChannelBuilderOptions;
import org.springframework.grpc.client.GrpcChannelFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** AC16-08, 10 and 11: how the channel behaves when Production is off, silent, back, or back with another address. No Docker. */
class SpecificationGatewayTest {
    @Configuration(proxyBeanMethods = false)
    @ImportAutoConfiguration({SslAutoConfiguration.class, GrpcClientAutoConfiguration.class})
    @Import(GrpcSpecificationGateway.class)
    static class Client {}

    /** The client as the service builds it, without the rest of the service. */
    static ConfigurableApplicationContext client(String host, int port) {
        return new SpringApplicationBuilder(Client.class).web(WebApplicationType.NONE).bannerMode(Banner.Mode.OFF)
                .run("--spring.grpc.client.channel.production.target=static://" + host + ":" + port);
    }
    /** What the gateway says, on behalf of a person: null when the specification is there. */
    static Cause read(GrpcSpecificationGateway gateway) {
        var token = Jwt.withTokenValue("header.payload.signature").header("alg", "none").subject("test-user").issuedAt(Instant.now()).build();
        SecurityContextHolder.setContext(new SecurityContextImpl(new JwtAuthenticationToken(token)));
        try {
            assertThat(gateway.read(Events.PF026).tolerances()).contains("±");
            return null;
        } catch (SpecificationUnavailable e) {
            return e.reason();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
    private static Duration since(long start) { return Duration.ofNanos(System.nanoTime() - start); }

    @Test
    void withoutAPersonThereIsNoCall() throws Exception {
        try (var production = new TrialProduction(); var context = client("127.0.0.1", production.port())) {
            var gateway = context.getBean(GrpcSpecificationGateway.class);
            assertThatThrownBy(() -> gateway.read(Events.PF026)).isInstanceOf(IllegalStateException.class);
            assertThat(production.calls).isEmpty();
        }
    }

    /** The limit covers the connection too: the port opens, then nobody speaks. */
    @Test
    void aConnectionThatNeverCompletesEndsWithinTheLimit() throws Exception {
        try (var mute = new ServerSocket(0, 10, InetAddress.getByName("127.0.0.1")); var context = client("127.0.0.1", mute.getLocalPort())) {
            long start = System.nanoTime();
            assertThat(read(context.getBean(GrpcSpecificationGateway.class))).isEqualTo(Cause.TIMEOUT);
            assertThat(since(start)).isLessThan(Duration.ofSeconds(5));
        }
    }

    /**
     * A server that refuses the call saying it has not processed it: the one case that the library repeats by itself.
     * The plain channel shows that the repetition exists.
     */
    @Test
    void notEvenTheLibraryRepeatsTheCall() throws Exception {
        var received = new AtomicInteger();
        var group = new NioEventLoopGroup(1);
        var server = new ServerBootstrap().group(group).channel(NioServerSocketChannel.class).childHandler(new ChannelInitializer<SocketChannel>() {
            @Override protected void initChannel(SocketChannel channel) {
                channel.pipeline().addLast(Http2FrameCodecBuilder.forServer().build(), new SimpleChannelInboundHandler<Http2StreamFrame>() {
                    @Override protected void channelRead0(ChannelHandlerContext context, Http2StreamFrame frame) {
                        if (!(frame instanceof Http2HeadersFrame)) return;
                        received.incrementAndGet();
                        context.writeAndFlush(new DefaultHttp2ResetFrame(Http2Error.REFUSED_STREAM).stream(frame.stream()));
                    }
                });
            }
        }).bind("127.0.0.1", 0).sync().channel();
        int port = ((java.net.InetSocketAddress) server.localAddress()).getPort();
        try (var context = client("127.0.0.1", port)) {
            assertThat(read(context.getBean(GrpcSpecificationGateway.class))).isEqualTo(Cause.UNREACHABLE);
            assertThat(received).hasValue(1);
            received.set(0);
            assertThatThrownBy(() -> plainCall(plain(context))).isInstanceOf(StatusRuntimeException.class);
            assertThat(received).as("il canale senza correzione ripete").hasValueGreaterThan(1);
        } finally {
            server.close().sync();
            group.shutdownGracefully(0, 1, TimeUnit.SECONDS).sync();
        }
    }

    /** The same channel, as the library gives it. */
    private static ManagedChannel plain(ConfigurableApplicationContext context) {
        return context.getBean(GrpcChannelFactory.class).createChannel("production", ChannelBuilderOptions.defaults());
    }
    private static void plainCall(ManagedChannel channel) {
        WorkOrderSpecificationsGrpc.newBlockingStub(channel).withDeadlineAfter(3, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
    }

    /**
     * The outage lasts until the plain channel, after four failed connections, waits more than three seconds before the
     * fifth. Production comes back at the start of that wait: the plain channel still fails, the gateway reads at once.
     * A port each: for a few seconds after a failed read the library still opens connections, without calls, for the
     * channel of the gateway, and on a shared port they would be taken for those of the plain one.
     */
    @Test
    void afterALongOutageTheFirstReadSucceeds() throws Exception {
        var local = InetAddress.getByName("127.0.0.1");
        try (var off = new ServerSocket(0, 50, local); var offForPlain = new ServerSocket(0, 50, local);
             var context = client("127.0.0.1", off.getLocalPort()); var plainContext = client("127.0.0.1", offForPlain.getLocalPort())) {
            var closing = CompletableFuture.runAsync(() -> closeEveryConnection(off));
            offForPlain.setSoTimeout(15_000);
            var gateway = context.getBean(GrpcSpecificationGateway.class);
            var plain = plain(plainContext);
            plain.getState(true);
            for (int failure = 1; failure <= 4; failure++) {
                // Closed as soon as it opens: a failed connection, but one that can be counted.
                offForPlain.accept().close();
                assertThat(read(gateway)).isEqualTo(Cause.UNREACHABLE);
            }
            off.close();
            offForPlain.close();
            closing.get(5, TimeUnit.SECONDS);
            try (var production = new TrialProduction("127.0.0.1", off.getLocalPort()); var forPlain = new TrialProduction("127.0.0.1", offForPlain.getLocalPort())) {
                long back = System.nanoTime();
                assertThat(read(gateway)).isNull();
                assertThat(since(back)).isLessThan(Duration.ofSeconds(10));
                assertThatThrownBy(() -> plainCall(plain)).as("il canale senza correzione attende ancora").isInstanceOf(StatusRuntimeException.class);
                assertThat(production.calls).hasSize(1);
                assertThat(forPlain.calls).isEmpty();
            }
        }
    }

    private static void closeEveryConnection(ServerSocket off) {
        while (!off.isClosed()) {
            try { off.accept().close(); } catch (IOException e) { /* the port has been closed: the loop ends */ }
        }
    }

    /** Starting again from scratch, because one read has expired, does not touch the reads still waiting. */
    @Test
    void theCallsInProgressGoOnWhenAnotherOneFails() throws Exception {
        try (var production = new TrialProduction(); var context = client("127.0.0.1", production.port())) {
            var gateway = context.getBean(GrpcSpecificationGateway.class);
            var release = new CompletableFuture<Void>();
            var held = new CompletableFuture<Void>();
            production.behaviour = (request, observer) -> {
                release.thenRun(() -> TrialProduction.ANSWERS.accept(request, observer));
                held.complete(null);
            };
            var waiting = CompletableFuture.supplyAsync(() -> read(gateway));
            // Not when the call is counted: an instant later it would still take the behaviour of the next one.
            held.get(10, TimeUnit.SECONDS);
            production.behaviour = TrialProduction.refuse(io.grpc.Status.Code.UNAVAILABLE);
            assertThat(read(gateway)).isEqualTo(Cause.UNREACHABLE);
            release.complete(null);
            assertThat(waiting.get(10, TimeUnit.SECONDS)).isNull();
        }
    }

    // ---------------------------------------------------------------- another address

    /**
     * Production moves from 127.0.0.2 to 127.0.0.3 under the same name, as a container created again. In another JVM,
     * because Java reads once both the hosts file and the memory of the addresses. Without the shorter memory of
     * QualityApplication the read still fails after the ten seconds of the criterion.
     */
    @Test
    void aNewAddressIsFoundWithinTenSecondsOnlyWithTheShorterMemory(@TempDir Path folder) throws Exception {
        var corrected = moved(folder.resolve("corrected"), true);
        var plain = moved(folder.resolve("plain"), false);
        assertThat(corrected.get(60, TimeUnit.SECONDS)).contains("RITROVATA");
        assertThat(plain.get(60, TimeUnit.SECONDS)).contains("NON RITROVATA");
    }
    private static CompletableFuture<String> moved(Path folder, boolean corrected) throws IOException {
        var hosts = Files.createDirectory(folder).resolve("hosts");
        var process = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8",
                "-Djdk.net.hosts.file=" + hosts, "-cp", System.getProperty("surefire.test.class.path", System.getProperty("java.class.path")),
                Moved.class.getName(), hosts.toString(), "" + corrected).redirectErrorStream(true).start();
        return CompletableFuture.supplyAsync(() -> {
            try (var output = process.getInputStream()) {
                return new String(output.readAllBytes(), StandardCharsets.UTF_8).lines().filter(l -> l.contains("RITROVATA") || l.contains("Exception") || l.contains("Error"))
                        .reduce("", (a, b) -> a + b + "\n");
            } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
        });
    }
    static class Moved {
        public static void main(String[] args) throws Exception {
            var hosts = Path.of(args[0]);
            if (Boolean.parseBoolean(args[1])) QualityApplication.forgetAddressesSoon();
            Files.writeString(hosts, "127.0.0.2 production.test\n");
            var before = new TrialProduction("127.0.0.2", 0);
            int port = before.port();
            try (var context = client("production.test", port)) {
                var gateway = context.getBean(GrpcSpecificationGateway.class);
                if (read(gateway) != null) throw new IllegalStateException("prima lettura");
                before.close();
                Files.writeString(hosts, "127.0.0.3 production.test\n");
                try (var after = new TrialProduction("127.0.0.3", port)) {
                    long start = System.nanoTime();
                    boolean found = false;
                    while (!found && since(start).toMillis() < 10_000) {
                        found = read(gateway) == null;
                        if (!found) Thread.sleep(200);
                    }
                    System.out.println((found ? "RITROVATA dopo ms " : "NON RITROVATA dopo ms ") + since(start).toMillis());
                }
            }
            System.exit(0);
        }
    }
}
