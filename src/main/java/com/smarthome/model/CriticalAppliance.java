package com.smarthome.model;

// essential appliance that stays ON during blackout if capacity allows
public class CriticalAppliance extends Appliance {

    public CriticalAppliance() {
        super("CRIT-000", "Critical Appliance", 0.1);
    }

    public CriticalAppliance(String id, String name, double ratedPowerKw) {
        super(id, name, ratedPowerKw);
    }

    @Override
    public boolean isCritical() {
        return true;
    }
}
