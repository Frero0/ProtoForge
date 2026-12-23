package it.protoforge.production.infrastructure.messaging;

import it.protoforge.production.application.MachineFacts;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/** Receives the events of Maintenance, on a queue and a consumer of their own: neither service delays the other. */
@Component
public class MaintenanceEventListener {
    private final MessageProcessing processing;
    private final EventReader reader;
    private final MachineFacts facts;
    MaintenanceEventListener(MessageProcessing processing, EventReader reader, MachineFacts facts) { this.processing = processing; this.reader = reader; this.facts = facts; }

    @RabbitListener(id = "maintenance-events", queues = "production.maintenance-events")
    public void receive(Message message) { processing.process(message, reader::readMachine, facts::apply); }
}
