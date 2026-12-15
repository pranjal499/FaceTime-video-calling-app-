const defaultParticipantLimit = 8;

export function getMaxMeetingParticipants() {
    const configured = Number(process.env.MAX_MEETING_PARTICIPANTS ?? defaultParticipantLimit);
    return Number.isInteger(configured) && configured >= 2 && configured <= 100
        ? configured
        : defaultParticipantLimit;
}
