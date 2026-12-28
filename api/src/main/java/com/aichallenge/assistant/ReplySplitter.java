package com.aichallenge.assistant;

/** Splits a reply that arrives in pieces into the answer (before the marker) and the details (after it). */
class ReplySplitter {

    static final String MARKER = "[[DETAILS]]";

    private final StringBuilder held = new StringBuilder();
    private boolean inDetails;
    private boolean hasText;

    /** Adds the next piece and returns the text that is safe to show now. */
    String add(String piece) {
        held.append(piece);
        if (inDetails) return "";
        int marker = held.indexOf(MARKER);
        if (marker >= 0) {
            String text = take(marker);
            held.delete(0, MARKER.length());
            inDetails = true;
            return text;
        }
        // The marker can be cut in half between two pieces, so hold back anything that could be its start.
        int keep = Math.min(MARKER.length() - 1, held.length());
        while (!MARKER.startsWith(held.substring(held.length() - keep))) keep--;
        return take(held.length() - keep);
    }

    /** Text still held back when the reply ends. */
    String rest() {
        return inDetails ? "" : take(held.length());
    }

    String details() {
        return inDetails ? held.toString() : "";
    }

    boolean hasText() {
        return hasText;
    }

    private String take(int length) {
        String text = held.substring(0, length);
        held.delete(0, length);
        hasText |= !text.isBlank();
        return text;
    }
}
