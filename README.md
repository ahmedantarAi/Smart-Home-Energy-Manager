# EcoPulse — Smart Home Energy & Solar Manager (UN SDG 7)

> 🏆 **Best Project Award Winner** — Object-Oriented Programming (`CCS2303`), AASTMT CCIT (Fall 2026)

**EcoPulse** is a modular, **18-class Java 21 & JavaFX 21** smart-home energy management simulator aligned with **UN SDG 7 (Affordable and Clean Energy)**. It models a full 24-hour residential microgrid combining rooftop solar PV, an LFP battery bank with reserve protection, and the national grid—complete with automated blackout load shedding, atomic state persistence, a 12-option CLI, and an interactive dashboard.

## System Architecture & Specifications

- **18-Class OOP Architecture:** Clean separation across energy sources, smart appliances, priority-based load controller, persistence layer, CLI, and GUI.
- **4.0 kW Solar PV Array:** 85% effective conversion efficiency across a 24-hour irradiance curve.
- **8.0 kWh LFP Battery Bank:** 95% round-trip efficiency with a hard **40% reserve floor** to protect critical loads during grid outages.
- **8.0 kW National Grid & Blackout Load Shedding:** Automatic non-critical appliance shedding when grid power drops and battery hits reserve thresholds.
- **Atomic Persistence (`# SMART-HOME-SAVE-V1`):** Crash-safe save/load format preserving full device and simulation state.
- **Environmental & Cost Telemetry:** Tracks real-time savings (**2.00 EGP/kWh** saved) and carbon reduction (**0.50 kg CO₂/kWh** prevented).
- **Verified Test Suite:** **16/16 JUnit 5 tests passing** via Maven (`mvn clean test`).

## Tech Stack

- **Language:** Pure Java 21
- **UI:** JavaFX 21 + 12-option Interactive CLI
- **Build & Testing:** Apache Maven, JUnit 5

## Quick Start

```bash
# Run the full JUnit 5 test suite (16/16 passing)
mvn clean test

# Build the project
mvn clean package
```

## License

MIT License — Ahmed El Sheikh
