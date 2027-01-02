package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import com.github.dockerjava.api.model.Capability;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.Normalizer;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;

/**
 * First stage of TSK-18: the real Gotenberg prints a sample page that looks like the inspection report. Nothing of the service is
 * involved yet. Image, options and limits are read from infra/compose.gotenberg.yaml: no second copy of version and digest.
 */
@Testcontainers
class GotenbergTrialTest {
    private static final Map<String, Object> SERVICE = service();
    private static final JsonNode REPORTS = Events.read("contracts/inspection-report/inspection-report-demo-data.json").get("reports");
    private static final JsonNode LIMITS = Events.read("contracts/inspection-report/inspection-report-demo-data.json").get("limits");
    private static final String ROUTE = "/forms/chromium/convert/html";
    private static final double MILLIMETRE = 72 / 25.4;

    @Container
    private static final GenericContainer<?> GOTENBERG = container();
    private static final HttpClient CLIENT = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();

    // -- container, as described by Compose --

    @SuppressWarnings("unchecked")
    private static Map<String, Object> service() {
        try (var file = Files.newBufferedReader(ContractSchema.ROOT.resolve("infra/compose.gotenberg.yaml"), StandardCharsets.UTF_8)) {
            return ((Map<String, Map<String, Map<String, Object>>>) (Object) new Yaml().load(file)).get("services").get("gotenberg");
        } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    @SuppressWarnings({"unchecked", "resource"})
    private static GenericContainer<?> container() {
        long memory = megabytes("mem_limit");
        var folders = ((List<String>) SERVICE.get("tmpfs")).stream().map(f -> f.split(":", 2)).collect(java.util.stream.Collectors.toMap(f -> f[0], f -> f[1]));
        return new GenericContainer<>(DockerImageName.parse((String) SERVICE.get("image")))
                .withEnv((Map<String, String>) SERVICE.get("environment"))
                .withTmpFs(folders)
                .withExposedPorts(3000)
                .withCreateContainerCmdModifier(command -> command.withUser((String) SERVICE.get("user")).getHostConfig()
                        .withReadonlyRootfs((Boolean) SERVICE.get("read_only"))
                        .withCapDrop(Capability.valueOf(((List<String>) SERVICE.get("cap_drop")).getFirst()))
                        .withSecurityOpts((List<String>) SERVICE.get("security_opt"))
                        .withMemory(memory).withMemorySwap(megabytes("memswap_limit")))
                .waitingFor(Wait.forHttp("/health").forPort(3000));
    }
    private static long megabytes(String name) { return Long.parseLong(((String) SERVICE.get(name)).replace("m", "")) << 20; }

    // -- sample page, shared with tools/testing/gotenberg-trial.py --

    private static String sample(String name) throws IOException {
        return Files.readString(ContractSchema.ROOT.resolve("tools/testing/inspection-report").resolve(name), StandardCharsets.UTF_8);
    }
    /** Text before, inside and after a block marked with &lt;!--name--&gt; and &lt;!--/name--&gt;. */
    private static String[] cut(String text, String name) {
        var parts = text.split(Pattern.quote("<!--" + name + "-->") + "|" + Pattern.quote("<!--/" + name + "-->"), -1);
        assertThat(parts).as("blocco " + name).hasSize(3);
        return parts;
    }
    /** The five pieces of the dataset, with the difficult texts. */
    private static String dataset(String extra) throws IOException {
        var outer = cut(sample("page.html"), "dataset");
        var inner = cut(outer[2], "pezzo");
        return filled(outer[0] + outer[1] + inner[0] + extra + inner[2], 5);
    }
    /** As many pieces and checks as asked, every check with the same note. */
    private static String repeated(int pieces, int checks, String note) throws IOException {
        var outer = cut(sample("page.html"), "dataset");
        var inner = cut(outer[2], "pezzo");
        var piece = cut(inner[1], "verifica");
        var page = new StringBuilder(outer[0]).append(inner[0]);
        for (int p = 1; p <= pieces; p++) {
            page.append(piece[0].replace("{pezzo}", "%03d".formatted(p)));
            for (int c = 1; c <= checks; c++) page.append(piece[1].replace("{verifica}", "" + c)
                    .replace("{esito}", c == checks ? "Accettato" : "Respinto · Foratura fuori asse").replace("{nota}", "<p class=\"nota\">" + note + "</p>"));
            page.append(piece[2]);
        }
        return filled(page.append(inner[2]).toString(), pieces);
    }
    private static String filled(String page, int pieces) { return page.replace("{pezzi}", "" + pieces).replace("{a-capo}", "normal"); }

    // -- request --

    private static HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://" + GOTENBERG.getHost() + ":" + GOTENBERG.getMappedPort(3000) + path)).timeout(Duration.ofSeconds(30));
    }
    private static HttpRequest conversion(String path, String page) throws IOException {
        String boundary = UUID.randomUUID().toString();
        var body = new StringBuilder();
        for (var file : List.of(Map.entry("index.html", page), Map.entry("footer.html", sample("footer.html"))))
            body.append("--%s\r\nContent-Disposition: form-data; name=\"files\"; filename=\"%s\"\r\nContent-Type: text/html\r\n\r\n".formatted(boundary, file.getKey()))
                    .append(file.getValue()).append("\r\n");
        for (var field : List.of("paperSize=A4", "marginTop=15mm", "marginBottom=20mm", "marginLeft=15mm", "marginRight=15mm", "failOnResourceLoadingFailed=true")) {
            var pair = field.split("=");
            body.append("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n".formatted(boundary, pair[0], pair[1]));
        }
        body.append("--").append(boundary).append("--\r\n");
        return request(path).header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofString(body.toString(), StandardCharsets.UTF_8)).build();
    }
    private static HttpResponse<byte[]> convert(String page) throws Exception { return CLIENT.send(conversion(ROUTE, page), BodyHandlers.ofByteArray()); }

    private static PDDocument pdf(HttpResponse<byte[]> answer) throws IOException {
        assertThat(answer.statusCode()).as(() -> new String(answer.body(), StandardCharsets.UTF_8)).isEqualTo(200);
        assertThat(answer.headers().firstValue("Content-Type")).hasValue("application/pdf");
        return Loader.loadPDF(answer.body());
    }
    /** The comparison rules of the dataset: NFKC, without spaces and line breaks. */
    private static String comparable(String text) { return Normalizer.normalize(text, Normalizer.Form.NFKC).replaceAll("\\s+", ""); }
    private static String text(PDDocument document) throws IOException { return comparable(new PDFTextStripper().getText(document)); }

    /** Every page carries its own number and the total. */
    private static void numbered(PDDocument document) throws IOException {
        int total = document.getNumberOfPages();
        for (int page = 1; page <= total; page++) {
            var stripper = new PDFTextStripper();
            stripper.setStartPage(page); stripper.setEndPage(page);
            assertThat(comparable(stripper.getText(document))).as("pagina " + page).contains("PF-DEMO-005·Pagina" + page + "di" + total);
        }
    }

    // -- tests --

    @Test
    void versionAndDigestAreFixed() {
        assertThat((String) SERVICE.get("image")).matches("gotenberg/gotenberg:\\d+\\.\\d+\\.\\d+-chromium@sha256:[0-9a-f]{64}");
    }

    @Test
    void containerCannotWriteOutsideItsMemoryFolders() throws Exception {
        // /var/tmp is open to every user: only the read-only file system can refuse.
        assertThat(GOTENBERG.execInContainer("touch", "/var/tmp/prova").getStderr()).contains("Read-only file system");
        assertThat(GOTENBERG.execInContainer("id", "-u").getStdout().strip()).isEqualTo("1001");
        assertThat(GOTENBERG.execInContainer("cat", "/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory.swap.max").getStdout().split("\\s+"))
                .containsExactly("" + megabytes("mem_limit"), "0");
    }

    @Test
    void difficultTextsAreReadableAndInOrder() throws Exception {
        var sample = REPORTS.get("cases").valueStream().filter(c -> c.get("id").asString().equals("pfDemo005")).findFirst().orElseThrow().get("expect");
        try (var document = pdf(convert(dataset("")))) {
            var text = text(document);
            sample.get("mustContain").forEach(expected -> assertThat(text).contains(comparable(expected.asString())));
            var lines = new PDFTextStripper().getText(document).lines().toList();
            sample.get("sameLine").forEach(expected -> assertThat(lines).anyMatch(line -> line.contains(expected.asString())));
            REPORTS.get("mustNotContain").forEach(forbidden -> assertThat(text.toLowerCase()).doesNotContain(comparable(forbidden.asString()).toLowerCase()));
            assertThat(document.getDocumentInformation().getTitle()).isEqualTo(sample.get("title").asString());
            assertThat(text).containsSubsequence(Stream.of("PF-DEMO-005-P003", "Misurati 12,31 mm", "Rilavorazione completata · 18 dicembre 2026, 09:00:00 UTC",
                    "Difetto superficiale", "Rilavorazione completata · 18 dicembre 2026, 10:30:00 UTC", "Superficie ripresa").map(GotenbergTrialTest::comparable).toList());
            numbered(document);
        }
    }

    /** Every glyph, the long word included, stays inside the margins of an A4 page; the font is the one of the image, embedded. */
    @Test
    void textStaysInsideThePageWithTheExpectedFont() throws Exception {
        var fonts = new java.util.TreeSet<String>();
        var outside = new ArrayList<String>();
        try (var document = pdf(convert(dataset("")))) {
            new PDFTextStripper() {
                @Override protected void processTextPosition(TextPosition glyph) {
                    if (!glyph.getFont().isEmbedded()) outside.add("carattere non incorporato: " + glyph.getFont().getName());
                    fonts.add(glyph.getFont().getName().replaceFirst("^[A-Z]{6}\\+", ""));
                    if (glyph.getXDirAdj() < 15 * MILLIMETRE - 1 || glyph.getXDirAdj() + glyph.getWidthDirAdj() > glyph.getPageWidth() - 15 * MILLIMETRE + 1)
                        outside.add(glyph.getUnicode() + " a " + glyph.getXDirAdj());
                }
            }.getText(document);
            assertThat(document.getPage(0).getMediaBox().getWidth()).isBetween(594f, 596.5f);
            assertThat(document.getPage(0).getMediaBox().getHeight()).isBetween(841f, 843.5f);
        }
        assertThat(outside).isEmpty();
        assertThat(fonts).allMatch(name -> name.startsWith("LiberationSans"));
    }

    @Test
    void scriptsDoNotRunAndNothingIsLoadedFromOutside() throws Exception {
        var script = "<p id=\"qui\">intatto</p><script>document.getElementById('qui').textContent = 'eseguito'; document.title = 'alterato'</script>";
        try (var document = pdf(convert(dataset(script)))) {
            assertThat(text(document)).contains("intatto").doesNotContain("eseguito");
            assertThat(document.getDocumentInformation().getTitle()).isEqualTo("Rapporto di collaudo PF-DEMO-005");
        }
        // A file that should have come with the page makes the conversion fail. An address refused by the outbound rules does not: the
        // resource is left out and the refusal is in the log. That no request leaves is proved by tools/testing/gotenberg-trial.py.
        assertThat(convert(dataset("<img src=\"manca.png\">")).statusCode()).isEqualTo(409);
        var trace = UUID.randomUUID().toString();
        var refused = conversion(ROUTE, dataset("<img src=\"http://192.0.2.1/esterna.png\">"));
        pdf(CLIENT.send(HttpRequest.newBuilder(refused, (name, value) -> true).header("Gotenberg-Trace", trace).build(), BodyHandlers.ofByteArray())).close();
        assertThat(logsOf(trace)).contains("outbound request blocked").contains("http://192.0.2.1/esterna.png").doesNotContain("Superficie ripresa");
    }

    /** All the lines so far, once the last one of the given request has arrived: Docker delivers them after the answer. */
    private static String logsOf(String trace) throws InterruptedException {
        long end = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        while (true) {
            String logs = GOTENBERG.getLogs();
            if (logs.lines().anyMatch(line -> line.contains("request handled") && line.contains(trace))) return logs;
            assertThat(System.nanoTime()).as("riga finale della richiesta " + trace).isLessThan(end);
            Thread.sleep(20);
        }
    }

    @Test
    void unusedRoutesAreOff() throws Exception {
        for (var path : List.of("/forms/libreoffice/convert", "/forms/convert", "/forms/convert/html", "/forms/pdf/merge", "/forms/pdf/flatten"))
            assertThat(CLIENT.send(conversion(path, dataset("")), BodyHandlers.discarding()).statusCode()).as(path).isEqualTo(404);
        assertThat(CLIENT.send(request("/debug").build(), BodyHandlers.discarding()).statusCode()).isEqualTo(404);
    }

    /** 200 pieces, 1000 checks, notes of 500 characters: the largest report of the contract, within its time and size. */
    @Test
    void largestReportFits() throws Exception {
        int pieces = LIMITS.get("pieces").asInt(), checks = LIMITS.get("inspections").asInt() / pieces;
        var note = "Quota controllata con il calibro: entro ±0,1 mm, superficie regolare, foro Ø 8 µm, nessuna bava. ".repeat(6).substring(0, 500);
        long started = System.nanoTime();
        var answer = convert(repeated(pieces, checks, note));
        var elapsed = Duration.ofNanos(System.nanoTime() - started);
        try (var document = pdf(answer)) {
            var text = text(document);
            assertThat(text).contains("PF-DEMO-005-P001", "PF-DEMO-005-P200");
            assertThat(Pattern.compile(Pattern.quote(comparable(note))).matcher(text.replaceAll("PF-DEMO-005·Pagina\\d+di\\d+", "")).results().count()).isEqualTo((long) pieces * checks);
            numbered(document);
            System.out.printf("Gotenberg: %d pezzi e %d verifiche in %d ms, %d pagine, %d KiB%n", pieces, pieces * checks, elapsed.toMillis(), document.getNumberOfPages(), answer.body().length / 1024);
        }
        assertThat(elapsed).isLessThan(Duration.ofSeconds(LIMITS.get("gotenbergSeconds").asInt()));
        assertThat(answer.body().length).isLessThan(LIMITS.get("pdfBytes").asInt());
        assertThat(GOTENBERG.execInContainer("cat", "/sys/fs/cgroup/memory.events").getStdout()).contains("oom 0", "oom_kill 0");
    }

    @Test
    void fullQueueRefusesAtOnceAndThenRecovers() throws Exception {
        var request = conversion(ROUTE, repeated(100, 5, "Nota di prova"));
        var answers = IntStream.range(0, 12).mapToObj(n -> CLIENT.sendAsync(request, BodyHandlers.discarding())).toList();
        var states = answers.stream().map(CompletableFuture::join).map(HttpResponse::statusCode).toList();
        assertThat(states).containsOnly(200, 429);
        assertThat(states.stream().filter(s -> s == 200).count()).isGreaterThanOrEqualTo(4);
        pdf(convert(dataset(""))).close();
    }
}
