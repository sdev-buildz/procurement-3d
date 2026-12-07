package main

import (
	"encoding/json"
	"math"
)

const nominalCycleTimeSeconds = 420

// deriveMissingAnalytics fills analytics omitted from a packet without replacing supplied values.
func deriveMissingAnalytics(telemetry *CuringTelemetry, fields map[string]json.RawMessage) {
	temperatureC := (telemetry.MouldTopTemperatureC +
		telemetry.MouldBottomTemperatureC +
		telemetry.BladderTemperatureC) / 3
	pressureBar := telemetry.BladderPressureBar
	cycleTimeVariationPercent := math.Abs(
		telemetry.CycleTimeSeconds-nominalCycleTimeSeconds,
	) / nominalCycleTimeSeconds * 100

	pressureDeviation := pressureBar < 16 || pressureBar > 20.5
	temperatureDeviation := temperatureC < 168 || temperatureC > 174
	activeAlarm := telemetry.AlarmCode != "NORMAL" || !telemetry.DoorInterlockClosed
	highVariation := cycleTimeVariationPercent > 5

	alert := ""
	switch {
	case telemetry.AlarmCode == "PRESSURE_DEVIATION" || pressureDeviation:
		alert = "Pressure deviation"
	case telemetry.AlarmCode == "TEMPERATURE_DEVIATION" || temperatureDeviation:
		alert = "Temperature deviation"
	case !telemetry.DoorInterlockClosed || telemetry.AlarmCode == "DOOR_INTERLOCK":
		alert = "Safety interlock open"
	case telemetry.PacketLossPercent > 1:
		alert = "Data quality warning"
	case highVariation:
		alert = "Cycle-time drift"
	default:
		alert = "Normal"
	}

	if _, present := fields["cycleTimeMs"]; !present {
		telemetry.CycleTimeMs = int(math.Round(telemetry.CycleTimeSeconds * 1000))
	}
	if _, present := fields["cycleTimeVariationPercent"]; !present {
		telemetry.CycleTimeVariationPercent = roundTo(cycleTimeVariationPercent, 1)
	}
	if _, present := fields["alert"]; !present {
		telemetry.Alert = alert
	} else {
		alert = telemetry.Alert
	}
	if _, present := fields["rootCause"]; !present {
		telemetry.RootCause = rootCauseForAlert(alert)
	}
	if _, present := fields["oeePercent"]; !present {
		telemetry.OEEPercent = roundTo(clamp(
			91-telemetry.PacketLossPercent*0.55-boolValue(highVariation, 3)-boolValue(activeAlarm, 4),
			68,
			96,
		), 1)
	}
	if _, present := fields["machineHealthPercent"]; !present {
		telemetry.MachineHealthPercent = roundTo(clamp(
			97-telemetry.PacketLossPercent*0.8-boolValue(activeAlarm, 4)-boolValue(pressureDeviation || temperatureDeviation, 3),
			72,
			99,
		), 1)
	}
	if _, present := fields["temperatureC"]; !present {
		telemetry.TemperatureC = roundTo(temperatureC, 1)
	}
	if _, present := fields["pressureBar"]; !present {
		telemetry.PressureBar = roundTo(pressureBar, 2)
	}
	if _, present := fields["connectionState"]; !present {
		switch {
		case telemetry.PacketLossPercent >= 8:
			telemetry.ConnectionState = "reconnecting"
		case telemetry.PacketLossPercent > 1:
			telemetry.ConnectionState = "degraded"
		default:
			telemetry.ConnectionState = "connected"
		}
	}
}

// rootCauseForAlert maps an analytics alert to its default diagnostic cause.
func rootCauseForAlert(alert string) string {
	switch alert {
	case "Pressure deviation":
		return "Steam or bladder pressure outside the curing recipe range"
	case "Temperature deviation":
		return "Mould or bladder temperature outside the curing recipe range"
	case "Safety interlock open":
		return "Curing machine safety-door interlock"
	case "Data quality warning":
		return "PLC communication packet loss"
	case "Cycle-time drift":
		return "Cycle time deviated from the nominal curing recipe"
	default:
		return "No active fault"
	}
}

// clamp limits a value to an inclusive range.
func clamp(value, minimum, maximum float64) float64 {
	return math.Min(maximum, math.Max(minimum, value))
}

// roundTo rounds a value to the requested number of decimal places.
func roundTo(value float64, places int) float64 {
	factor := math.Pow10(places)
	return math.Round(value*factor) / factor
}

// boolValue returns amount when value is true and zero otherwise.
func boolValue(value bool, amount float64) float64 {
	if value {
		return amount
	}
	return 0
}
