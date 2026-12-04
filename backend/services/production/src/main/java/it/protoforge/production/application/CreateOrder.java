package it.protoforge.production.application;

public record CreateOrder(String code, int quantity, String specificationId,
                          int specificationRevision, String quoteId) {}
