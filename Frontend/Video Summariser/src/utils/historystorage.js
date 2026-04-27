export function saveSummaryToHistory(videoUrl, summary) {
    const history = JSON.parse(localStorage.getItem("summaryHistory")) || []

    const newItem = {
        id: Date.now(),
        videoUrl,
        summary,
        createdAt: new Date().toISOString(),
    }

    history.unshift(newItem)
    localStorage.setItem("summaryHistory", JSON.stringify(history))
    }

    export function getSummaryHistory() {
    return JSON.parse(localStorage.getItem("summaryHistory")) || []
}
