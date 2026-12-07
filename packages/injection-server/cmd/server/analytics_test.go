package main

import (
	"encoding/json"
	"testing"
)

func TestDeriveMissingAnalytics(t *testing.T) {
	telemetry := CuringTelemetry{
		CycleTimeSeconds:        450,
		MouldTopTemperatureC:    171,
		MouldBottomTemperatureC: 170,
		BladderTemperatureC:     169,
		BladderPressureBar:      22,
		DoorInterlockClosed:     false,
		AlarmCode:               "PRESSURE_DEVIATION",
		PacketLossPercent:       9,
	}

	deriveMissingAnalytics(&telemetry, map[string]json.RawMessage{})

	if telemetry.CycleTimeMs != 450000 ||
		telemetry.CycleTimeVariationPercent != 7.1 ||
		telemetry.Alert != "Pressure deviation" ||
		telemetry.RootCause != "Steam or bladder pressure outside the curing recipe range" ||
		telemetry.OEEPercent != 79.1 ||
		telemetry.MachineHealthPercent != 82.8 ||
		telemetry.TemperatureC != 170 ||
		telemetry.PressureBar != 22 ||
		telemetry.ConnectionState != "reconnecting" {
		t.Fatalf("unexpected derived analytics: %+v", telemetry)
	}
}

func TestDeriveMissingAnalyticsPreservesPacketValues(t *testing.T) {
	telemetry := CuringTelemetry{
		CycleTimeSeconds:          420,
		MouldTopTemperatureC:      171,
		MouldBottomTemperatureC:   170,
		BladderTemperatureC:       169,
		BladderPressureBar:        18,
		DoorInterlockClosed:       true,
		AlarmCode:                 "NORMAL",
		PacketLossPercent:         0.4,
		CycleTimeMs:               0,
		CycleTimeVariationPercent: 0,
		Alert:                     "Custom alert",
		RootCause:                 "Custom cause",
		OEEPercent:                0,
		MachineHealthPercent:      0,
		TemperatureC:              0,
		PressureBar:               0,
		ConnectionState:           "custom",
	}
	fields := map[string]json.RawMessage{
		"cycleTimeMs":               json.RawMessage("0"),
		"cycleTimeVariationPercent": json.RawMessage("0"),
		"alert":                     json.RawMessage(`"Custom alert"`),
		"rootCause":                 json.RawMessage(`"Custom cause"`),
		"oeePercent":                json.RawMessage("0"),
		"machineHealthPercent":      json.RawMessage("0"),
		"temperatureC":              json.RawMessage("0"),
		"pressureBar":               json.RawMessage("0"),
		"connectionState":           json.RawMessage(`"custom"`),
	}

	deriveMissingAnalytics(&telemetry, fields)

	if telemetry.CycleTimeMs != 0 ||
		telemetry.CycleTimeVariationPercent != 0 ||
		telemetry.Alert != "Custom alert" ||
		telemetry.RootCause != "Custom cause" ||
		telemetry.OEEPercent != 0 ||
		telemetry.MachineHealthPercent != 0 ||
		telemetry.TemperatureC != 0 ||
		telemetry.PressureBar != 0 ||
		telemetry.ConnectionState != "custom" {
		t.Fatalf("packet analytics were changed: %+v", telemetry)
	}
}
