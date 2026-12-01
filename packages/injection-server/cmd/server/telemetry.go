package main

import "time"

type CuringTelemetry struct {
	MachineID                 string    `json:"machineId"`
	Timestamp                 time.Time `json:"timestamp"`
	CycleTimeSeconds          float64   `json:"cycleTimeSeconds"`
	CycleCount                uint32    `json:"cycleCount"`
	CycleActive               bool      `json:"cycleActive"`
	MouldTopTemperatureC      float64   `json:"mouldTopTemperatureC"`
	MouldBottomTemperatureC   float64   `json:"mouldBottomTemperatureC"`
	BladderTemperatureC       float64   `json:"bladderTemperatureC"`
	SteamPressureBar          float64   `json:"steamPressureBar"`
	BladderPressureBar        float64   `json:"bladderPressureBar"`
	HydraulicOilTemperatureC  float64   `json:"hydraulicOilTemperatureC"`
	ClampForceKn              float64   `json:"clampForceKn"`
	DoorInterlockClosed       bool      `json:"doorInterlockClosed"`
	AlarmCode                 string    `json:"alarmCode"`
	CycleTimeMs               int       `json:"cycleTimeMs"`
	CycleTimeVariationPercent float64   `json:"cycleTimeVariationPercent"`
	Alert                     string    `json:"alert"`
	RootCause                 string    `json:"rootCause"`
	OEEPercent                float64   `json:"oeePercent"`
	MachineHealthPercent      float64   `json:"machineHealthPercent"`
	TemperatureC              float64   `json:"temperatureC"`
	PressureBar               float64   `json:"pressureBar"`
	PacketLossPercent         float64   `json:"packetLossPercent"`
	ConnectionState           string    `json:"connectionState"`
}
