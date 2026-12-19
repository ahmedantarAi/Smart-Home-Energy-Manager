package com.smarthome.exceptions;

// checked exception thrown when battery runs empty during a blackout
public class BatteryDepletedException extends Exception {

    private static final long serialVersionUID = 1L;

    public BatteryDepletedException() {
        super("Battery bank is depleted and cannot sustain remaining household loads.");
    }

    public BatteryDepletedException(String message) {
        super(message);
    }
}
