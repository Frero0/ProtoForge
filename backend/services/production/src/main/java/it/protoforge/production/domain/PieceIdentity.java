package it.protoforge.production.domain;

import java.util.OptionalInt;

/** Piece IDs of ADR-0007 §8: {code}-P{n}, with max(3, digits of the quantity) digits. */
public final class PieceIdentity {
    private PieceIdentity() {}

    public static String id(String workOrderCode, int quantity, int number) {
        int digits = Math.max(3, Integer.toString(quantity).length());
        return workOrderCode + "-P" + String.format("%0" + digits + "d", number);
    }

    /** The number of the piece, empty if the ID does not belong to the order: no other spelling is accepted. */
    public static OptionalInt number(String workOrderCode, int quantity, String pieceId) {
        String prefix = workOrderCode + "-P";
        if (!pieceId.startsWith(prefix)) return OptionalInt.empty();
        String digits = pieceId.substring(prefix.length());
        if (!digits.matches("[0-9]{3,10}")) return OptionalInt.empty();
        long number = Long.parseLong(digits);
        if (number < 1 || number > quantity || !id(workOrderCode, quantity, (int) number).equals(pieceId)) return OptionalInt.empty();
        return OptionalInt.of((int) number);
    }
}
