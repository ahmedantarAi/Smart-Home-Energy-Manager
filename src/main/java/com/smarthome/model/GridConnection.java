package com.smarthome.model;

import com.smarthome.exceptions.OverloadException;

// independent class (does not extend EnergyDevice); composed by SmartHome
public class GridConnection {

    private static final double EPSILON = 1e-9;
    private static final double MAX_VALUE_LIMIT = 1000000.0;

    private boolean available;
    private double maxMeterLoadKw;
    private double pricePerKwh;
    private double totalGridUsedKwh;
    private double currentImportKw;

    public GridConnection() {
        this(8.0, 2.0);
    }

    public GridConnection(double maxMeterLoadKw, double pricePerKwh) {
        validatePositive(maxMeterLoadKw, "maxMeterLoadKw");
        validateNonNegative(pricePerKwh, "pricePerKwh");
        this.available = true;
        this.maxMeterLoadKw = maxMeterLoadKw;
        this.pricePerKwh = pricePerKwh;
        this.totalGridUsedKwh = 0.0;
        this.currentImportKw = 0.0;
    }

    // throws OverloadException if demand exceeds meter limit
    public double drawPower(double kw) throws OverloadException {
        validateNonNegative(kw, "kw");
        if (!available) {
            this.currentImportKw = 0.0;
            return 0.0;
        }
        if (kw > this.maxMeterLoadKw + EPSILON) {
            double excess = kw - this.maxMeterLoadKw;
            throw new OverloadException(
                    String.format("Requested grid import (%.2f kW) exceeds meter limit (%.2f kW) by %.2f kW.",
                            kw, this.maxMeterLoadKw, excess),
                    excess);
        }
        double acceptedKw = Math.min(kw, this.maxMeterLoadKw);
        this.currentImportKw = acceptedKw;
        this.totalGridUsedKwh += acceptedKw;
        return acceptedKw;
    }

    public boolean isAvailable() {
        return available;
    }

    public void setAvailable(boolean status) {
        this.available = status;
        if (!status) {
            this.currentImportKw = 0.0;
        }
    }

    public double getMaxMeterLoadKw() {
        return maxMeterLoadKw;
    }

    public void setMaxMeterLoadKw(double maxMeterLoadKw) {
        validatePositive(maxMeterLoadKw, "maxMeterLoadKw");
        this.maxMeterLoadKw = maxMeterLoadKw;
    }

    public double getPricePerKwh() {
        return pricePerKwh;
    }

    public void setPricePerKwh(double pricePerKwh) {
        validateNonNegative(pricePerKwh, "pricePerKwh");
        this.pricePerKwh = pricePerKwh;
    }

    public double getTotalGridUsedKwh() {
        return totalGridUsedKwh;
    }

    public void setTotalGridUsedKwh(double totalGridUsedKwh) {
        validateNonNegative(totalGridUsedKwh, "totalGridUsedKwh");
        this.totalGridUsedKwh = totalGridUsedKwh;
    }

    public double getCurrentImportKw() {
        return currentImportKw;
    }

    public void resetCurrentImport() {
        this.currentImportKw = 0.0;
    }

    private static void validatePositive(double value, String fieldName) {
        if (!(value > 0.0 && value <= MAX_VALUE_LIMIT)) {
            throw new IllegalArgumentException(
                    fieldName + " must be > 0 and <= " + MAX_VALUE_LIMIT + ", got: " + value);
        }
    }

    private static void validateNonNegative(double value, String fieldName) {
        if (!(value >= 0.0 && value <= MAX_VALUE_LIMIT)) {
            throw new IllegalArgumentException(
                    fieldName + " must be >= 0 and <= " + MAX_VALUE_LIMIT + ", got: " + value);
        }
    }

    @Override
    public String toString() {
        return String.format(
                "GridConnection[available=%s, maxMeterLoad=%.2f kW, currentImport=%.2f kW, totalUsed=%.2f kWh]",
                available, maxMeterLoadKw, currentImportKw, totalGridUsedKwh);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof GridConnection)) {
            return false;
        }
        GridConnection other = (GridConnection) o;
        return this.available == other.available
                && Math.abs(this.maxMeterLoadKw - other.maxMeterLoadKw) <= EPSILON
                && Math.abs(this.pricePerKwh - other.pricePerKwh) <= EPSILON
                && Math.abs(this.totalGridUsedKwh - other.totalGridUsedKwh) <= EPSILON
                && Math.abs(this.currentImportKw - other.currentImportKw) <= EPSILON;
    }

    @Override
    public int hashCode() {
        int result = 17;
        result = 31 * result + (available ? 1 : 0);
        long m = Math.round(maxMeterLoadKw * 1000.0);
        long p = Math.round(pricePerKwh * 1000.0);
        long t = Math.round(totalGridUsedKwh * 1000.0);
        result = 31 * result + (int) (m ^ (m >>> 32));
        result = 31 * result + (int) (p ^ (p >>> 32));
        result = 31 * result + (int) (t ^ (t >>> 32));
        return result;
    }
}
