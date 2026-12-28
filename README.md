# EcoPulse — Smart Home Energy & Solar Manager (UN SDG 7)

> 🏆 **Best Project Award Winner** — Object-Oriented Programming (`CCS2303`), AASTMT CCIT (Fall 2026)

**EcoPulse** is a modular **Java 21 + JavaFX 21** and **React 18 / Three.js** smart-home energy management simulator aligned with **UN SDG 7 (Affordable and Clean Energy)**. It models a full 24-hour residential microgrid combining rooftop solar PV, an LFP battery bank with reserve protection, and the national grid—complete with automated blackout load shedding, atomic state persistence, a JavaFX desktop dashboard, and a live 3D villa frontend connected via an embedded JDK HTTP bridge (`WebBridgeServer`).

## System Architecture & Specifications

- **32-Class Java 21 Backend & JavaFX UI:** Modular OOP architecture across energy devices, smart appliances, priority-based load controller, atomic persistence layer, JavaFX 21 desktop UI, and local `WebBridgeServer` REST bridge (`127.0.0.1:8080`).
- **51-File React 18 / Three.js 3D Frontend (`gui-3d/`):** Interactive 3D smart villa built with React 18, Three.js (`@react-three/fiber`, `@react-three/drei`), TypeScript, and Vite 6.
- **4.0 kW Solar PV Array:** 85% effective conversion efficiency across a 24-hour irradiance curve with Sunny, Cloudy, and Rainy weather profiles.
- **8.0 kWh LFP Battery Bank:** 95% round-trip efficiency with a hard **40% reserve floor** to protect critical loads during grid outages.
- **8.0 kW National Grid & Blackout Load Shedding:** Automatic non-critical appliance shedding when grid power drops and battery hits reserve thresholds.
- **Atomic Persistence (`# SMART-HOME-SAVE-V1`):** Crash-safe save/load format using temporary sibling writes and atomic file replacement (`HomeFileManager`), preserving full device and simulation state.
- **Environmental & Cost Telemetry:** Tracks real-time savings (**2.00 EGP/kWh** saved) and carbon reduction (**0.50 kg CO₂/kWh** prevented) with UN SDG 7 report export.
- **Verified Test Suite:** **8/8 JUnit 5 tests passing** via Maven (`mvn clean test`).
- **Architecture Diagrams:** See [`Final_UML_Diagram_OOP_Project.png`](Final_UML_Diagram_OOP_Project.png) and [`Final_UML_Diagram_OOP_Project.drawio`](Final_UML_Diagram_OOP_Project.drawio).

## Tech Stack

- **Backend & Desktop UI:** Java 21, JavaFX 21, JDK `HttpServer` (`WebBridgeServer`)
- **3D Web UI:** React 18, TypeScript, Three.js, Vite 6 (`gui-3d/`)
- **Build & Testing:** Apache Maven, JUnit 5

## Quick Start

### 1. Run the JUnit 5 Test Suite (8/8 Passing)

```bash
mvn clean test
```

### 2. Launch the JavaFX Desktop Application

```bash
# Cross-platform via Maven
mvn javafx:run

# Or use the helper launcher scripts
run.bat      # Windows
./run.sh     # macOS / Linux
```

### 3. Launch the 3D Villa Web UI + Java Bridge

On Windows, run the combined launcher:

```bat
run-3d.bat
```

Or launch both processes manually on any platform:

```bash
# Terminal 1: Compile and start the Java HTTP bridge (default http://127.0.0.1:8080, override with ECOPULSE_PORT)
mvn -q compile
java -cp target/classes com.smarthome.ui.WebBridgeServer

# Terminal 2: Start the React / Three.js 3D frontend (http://localhost:5173)
cd gui-3d
npm ci
npm run dev
```

### 4. Production Build for the 3D Frontend

```bash
cd gui-3d
npm ci
npm run build
```

## License

MIT License — Ahmed El Sheikh
