package com.smarthome.model;

import java.util.Date;

public abstract class EnergyDevice {

    private String id;
    private String name;
    private boolean active;
    private Date dateAdded;

    public EnergyDevice() {
        this("UNKNOWN", "Unnamed Device");
    }

    public EnergyDevice(String id, String name) {
        this(id, name, false);
    }

    protected EnergyDevice(String id, String name, boolean active) {
        validateText(id, "Device ID");
        validateText(name, "Device name");
        this.id = id.trim();
        this.name = name.trim();
        this.active = active;
        this.dateAdded = new Date();
    }

    public void turnOn() {
        this.active = true;
    }

    public void turnOff() {
        this.active = false;
    }

    public boolean isActive() {
        return active;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        validateText(id, "Device ID");
        this.id = id.trim();
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        validateText(name, "Device name");
        this.name = name.trim();
    }

    // defensive copy so callers cannot modify internal Date
    public Date getDateAdded() {
        return dateAdded == null ? null : new Date(dateAdded.getTime());
    }

    public void setDateAdded(Date dateAdded) {
        if (dateAdded == null) {
            throw new IllegalArgumentException("dateAdded must not be null.");
        }
        this.dateAdded = new Date(dateAdded.getTime());
    }

    // abstract method implemented by subclasses
    public abstract double getCurrentPowerKw();

    private static void validateText(String value, String fieldName) {
        if (value == null || value.trim().length() == 0) {
            throw new IllegalArgumentException(fieldName + " must not be null or empty.");
        }
    }

    // override toString, equals, and hashCode by device id
    @Override
    public String toString() {
        return getClass().getSimpleName()
                + "[id=" + id
                + ", name=" + name
                + ", active=" + active
                + ", powerKw=" + String.format("%.3f", getCurrentPowerKw())
                + "]";
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof EnergyDevice)) {
            return false;
        }
        EnergyDevice other = (EnergyDevice) o;
        if (this.id == null) {
            return other.id == null;
        }
        return this.id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return id == null ? 0 : id.hashCode();
    }
}
