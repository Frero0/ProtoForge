package it.protoforge.production.infrastructure.messaging;

import org.springframework.amqp.rabbit.config.ContainerCustomizer;
import org.springframework.amqp.rabbit.listener.SimpleMessageListenerContainer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class ListenerConfiguration {
    /** Stopping the service lets the message in progress finish its attempts; beyond this time the broker delivers it again. */
    @Bean
    ContainerCustomizer<SimpleMessageListenerContainer> finishTheMessageInProgress() {
        return container -> container.setShutdownTimeout(25_000);
    }
}
