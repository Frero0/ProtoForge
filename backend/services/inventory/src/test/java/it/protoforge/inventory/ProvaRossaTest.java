package it.protoforge.inventory;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

// PROVA, NON INTEGRARE: test che fallisce di proposito (TSK-07, AC07-06).
class ProvaRossaTest {

    @Test
    void falliscePerProvareLaCi() {
        assertEquals(1, 2, "fallimento voluto della prova rossa");
    }
}
