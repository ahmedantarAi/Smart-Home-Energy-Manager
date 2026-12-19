package com.smarthome.model;

// interface implemented by power-generating devices (SolarPanel)
public interface PowerProducer {

    double generatePowerKw(int hour, String weather);
}
