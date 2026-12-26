package it.protoforge.production.infrastructure.messaging;

import it.protoforge.production.application.QualityFacts;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/** Receives the events of Quality. */
@Component
public class QualityEventListener {
    private final MessageProcessing processing;
    private final EventReader reader;
    private final QualityFacts facts;
    QualityEventListener(MessageProcessing processing, EventReader reader, QualityFacts facts) { this.processing = processing; this.reader = reader; this.facts = facts; }

    @RabbitListener(id = "quality-events", queues = "production.quality-events")
    public void receive(Message message) { processing.process(message, reader::read, facts::apply); }
}
