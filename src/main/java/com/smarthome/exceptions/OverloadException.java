package com.smarthome.exceptions;

// checked exception for grid or off-grid power overload
public class OverloadException extends Exception {

    private static final long serialVersionUID = 1L;
    private static final double MAX_VALID_EXCESS_KW = 1000000.0;

    private final double excessLoadKw;

    public OverloadException(double excessLoadKw) {
        this(String.format(
                "Electrical overload: requested load exceeds system capacity by %.2f kW.",
                sanitizeExcess(excessLoadKw)), excessLoadKw);
    }

    public OverloadException(String message, double excessLoadKw) {
        super(message);
        this.excessLoadKw = sanitizeExcess(excessLoadKw);
    }

    public double getExcessLoadKw() {
        return excessLoadKw;
    }

    private static double sanitizeExcess(double value) {
        if (!(value >= 0.0 && value <= MAX_VALID_EXCESS_KW)) {
            return 0.0;
        }
        return value;
    }
}
