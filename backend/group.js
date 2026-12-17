export function members(b) {
  return [...new Set([b.detail?.techId, ...(b.detail?.groupAssignments ?? []).map(x => x.techId)])]
    .filter(id => id != null)
}

export function stage(b, id) {
  if (b.paidAt) return 'finished'
  return id === b.detail?.techId ? b.progress || 'offered' : b.teamProgress?.[id]?.stage || 'offered'
}

export function anyStage(b, stages) {
  return [b.progress, ...members(b).map(id => stage(b, id))].some(s => stages.includes(s))
}
