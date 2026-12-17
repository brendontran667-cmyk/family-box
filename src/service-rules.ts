type RuleService = { name: string; description?: string; homeAddon?: boolean; homeBody?: boolean }

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim().replace(/\s+/g, ' ')

// Existing catalog entries receive defaults without changing their stored prices or descriptions.
export function serviceRuleDefaults(s: RuleService) {
  const name = plain(s.name)
  const addon = /^(cat toc|cao mat|ray tai|danh mat|se lo |lam mong|cha (?:hong )?got chan|cham (?:soc )?da mat co ban|nan mun)(?:\b|$)/.test(name)
  const body = /\b(body|toan than)\b/.test(name) ||
    /\bmassage (body|toan than)\b/.test(plain(s.description || ''))
  return { homeAddon: s.homeAddon ?? addon, homeBody: s.homeBody ?? body }
}

export function primaryAllowed(s: RuleService | undefined, mode: string) {
  return !!s && (mode !== 'home' || !s.homeAddon)
}

export function addonAllowed(primary: RuleService | undefined, extra: RuleService | undefined, mode: string) {
  return !!extra && (mode !== 'home' || !extra.homeAddon || !!primary?.homeBody)
}
