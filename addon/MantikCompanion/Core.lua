local ADDON_NAME = ...
local UPDATE_INTERVAL = 0.25

MantikDB = MantikDB or {}

local frame
local goldText
local timerText
local statusText
local ticker = 0
local sessionStartedAt
local sessionStartGold
local elapsedBeforeReload = 0

local function FormatMoney(copper)
    copper = math.max(0, tonumber(copper) or 0)
    local gold = math.floor(copper / 10000)
    local silver = math.floor((copper % 10000) / 100)
    local remainder = copper % 100
    return string.format("%dg %02ds %02dc", gold, silver, remainder)
end

local function FormatDuration(seconds)
    seconds = math.max(0, math.floor(seconds or 0))
    local hours = math.floor(seconds / 3600)
    local minutes = math.floor((seconds % 3600) / 60)
    local secs = seconds % 60
    return string.format("%02d:%02d:%02d", hours, minutes, secs)
end

local function CurrentMoney()
    if type(GetMoney) == "function" then
        local value = GetMoney()
        if type(value) == "number" then
            return value
        end
    end
    return 0
end

local function SetStatus(message)
    if statusText then
        statusText:SetText(message or "")
    end
end

local function UpdateDisplay()
    if not frame then
        return
    end

    if goldText then
        goldText:SetText("Gold: |cffffd700" .. FormatMoney(CurrentMoney()) .. "|r")
    end

    if timerText then
        local elapsed = elapsedBeforeReload
        if sessionStartedAt then
            elapsed = elapsed + (GetTime() - sessionStartedAt)
        end
        timerText:SetText("Farm-Session: |cff66ddff" .. FormatDuration(elapsed) .. "|r")
    end
end

local function SaveSession()
    local now = time()
    local elapsed = elapsedBeforeReload
    if sessionStartedAt then
        elapsed = elapsed + (GetTime() - sessionStartedAt)
    end

    local endGold = CurrentMoney()
    MantikDB.sessions = MantikDB.sessions or {}
    table.insert(MantikDB.sessions, 1, {
        startedAt = MantikDB.activeSessionStartedAt or now,
        endedAt = now,
        durationSeconds = math.floor(elapsed),
        startGold = sessionStartGold or endGold,
        endGold = endGold,
        goldDelta = endGold - (sessionStartGold or endGold),
    })

    while #MantikDB.sessions > 50 do
        table.remove(MantikDB.sessions)
    end

    MantikDB.activeSessionStartedAt = nil
    sessionStartedAt = nil
    sessionStartGold = nil
    elapsedBeforeReload = 0
    UpdateDisplay()
end

local function StartSession()
    if sessionStartedAt then
        SetStatus("Eine Farm-Session läuft bereits.")
        return
    end

    sessionStartedAt = GetTime()
    sessionStartGold = CurrentMoney()
    elapsedBeforeReload = 0
    MantikDB.activeSessionStartedAt = time()
    SetStatus("Farm-Session läuft.")
    UpdateDisplay()
end

local function StopSession()
    if not sessionStartedAt then
        SetStatus("Aktuell läuft keine Farm-Session.")
        return
    end

    SaveSession()
    SetStatus("Session gespeichert.")
end

local function CreateButton(parent, label, x, y, width, callback)
    local button = CreateFrame("Button", nil, parent, "UIPanelButtonTemplate")
    button:SetSize(width, 26)
    button:SetPoint("TOPLEFT", parent, "TOPLEFT", x, y)
    button:SetText(label)
    button:SetScript("OnClick", callback)
    return button
end

local function CreateWindow()
    frame = CreateFrame("Frame", "MantikCompanionFrame", UIParent, "BackdropTemplate")
    frame:SetSize(310, 190)
    frame:SetPoint("CENTER")
    frame:SetMovable(true)
    frame:EnableMouse(true)
    frame:RegisterForDrag("LeftButton")
    frame:SetScript("OnDragStart", frame.StartMoving)
    frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
    frame:SetClampedToScreen(true)

    if frame.SetBackdrop then
        frame:SetBackdrop({
            bgFile = "Interface/Buttons/WHITE8X8",
            edgeFile = "Interface/Buttons/WHITE8X8",
            edgeSize = 1,
            insets = { left = 1, right = 1, top = 1, bottom = 1 },
        })
        frame:SetBackdropColor(0.035, 0.045, 0.065, 0.97)
        frame:SetBackdropBorderColor(0.1, 0.65, 0.8, 0.9)
    end

    local title = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
    title:SetPoint("TOPLEFT", frame, "TOPLEFT", 16, -14)
    title:SetText("|cff66ddffMANTIK|r |cffffffffCOMPANION|r")

    local subtitle = frame:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
    subtitle:SetPoint("TOPLEFT", title, "BOTTOMLEFT", 0, -6)
    subtitle:SetText("WoW Forever  •  Version 0.1.0")

    goldText = frame:CreateFontString(nil, "OVERLAY", "GameFontNormal")
    goldText:SetPoint("TOPLEFT", frame, "TOPLEFT", 16, -62)

    timerText = frame:CreateFontString(nil, "OVERLAY", "GameFontNormal")
    timerText:SetPoint("TOPLEFT", frame, "TOPLEFT", 16, -88)

    statusText = frame:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
    statusText:SetPoint("BOTTOMLEFT", frame, "BOTTOMLEFT", 16, 16)
    statusText:SetText("Bereit. Viel Erfolg beim Farmen!")

    CreateButton(frame, "Start", 16, -112, 82, StartSession)
    CreateButton(frame, "Stop & Speichern", 108, -112, 132, StopSession)
    CreateButton(frame, "Schließen", 248, -112, 48, function()
        frame:Hide()
    end)

    UpdateDisplay()
end

local function ToggleWindow()
    if not frame then
        CreateWindow()
    end
    if frame:IsShown() then
        frame:Hide()
    else
        frame:Show()
        UpdateDisplay()
    end
end

SLASH_MANTIKCOMPANION1 = "/mantik"
SLASH_MANTIKCOMPANION2 = "/mc"
SlashCmdList.MANTIKCOMPANION = ToggleWindow

local eventFrame = CreateFrame("Frame")
eventFrame:RegisterEvent("PLAYER_LOGIN")
eventFrame:RegisterEvent("PLAYER_MONEY")
eventFrame:SetScript("OnEvent", function(_, event)
    if event == "PLAYER_LOGIN" then
        MantikDB.sessions = MantikDB.sessions or {}
        if MantikDB.activeSessionStartedAt then
            -- A reload ends the running timer safely; the next version can restore it
            -- with persisted elapsed time once the in-game behavior is validated.
            MantikDB.activeSessionStartedAt = nil
        end
        CreateWindow()
        frame:Hide()
        print("|cff66ddffMantik Companion|r geladen. Öffnen mit |cffffff00/mantik|r.")
    elseif event == "PLAYER_MONEY" then
        UpdateDisplay()
    end
end)

eventFrame:SetScript("OnUpdate", function(_, elapsed)
    ticker = ticker + elapsed
    if ticker >= UPDATE_INTERVAL then
        ticker = 0
        if sessionStartedAt then
            UpdateDisplay()
        end
    end
end)
