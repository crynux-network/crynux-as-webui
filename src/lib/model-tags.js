function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

const PROVIDER_OWNED_BY = new Set(['openai', 'anthropic', 'google'])

const PROVIDER_SOURCE_LABELS = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
}

export function normalizeOwnedBy(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase()
}

export function isProviderOwnedBy(ownedBy) {
  return PROVIDER_OWNED_BY.has(normalizeOwnedBy(ownedBy))
}

export function isProviderModel(model) {
  if (!model || model.isCustom) return false
  return isProviderOwnedBy(model.owned_by)
}

export function modelSourceLabel(model) {
  if (!model) return ''
  if (model.isCustom || !isProviderModel(model)) return 'Open source'
  return PROVIDER_SOURCE_LABELS[normalizeOwnedBy(model.owned_by)] || 'Provider'
}

export function modelDtype(model) {
  return typeof model?.dtype === 'string' ? model.dtype.trim().toLowerCase() : ''
}

export function modelLoras(model) {
  const loras = model?.loras
  if (!Array.isArray(loras) || loras.length === 0) return null
  return loras
}

export function modelQuantizationConfig(model) {
  if (model?.quantization_config == null) return null
  if (!isPlainObject(model.quantization_config)) return null
  return model.quantization_config
}

function formatBitLabel(bits) {
  const n = Number(bits)
  if (!Number.isFinite(n) || n <= 0) return ''
  return `${Math.trunc(n)}bit`
}

function bitsFromTruthyFlag(value, bits) {
  if (value === true || value === 1 || value === '1' || value === 'true') {
    return bits
  }
  return null
}

function bitsFromNumericField(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.trunc(value)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase()
    const match = trimmed.match(/^(\d+)\s*bit$/)
    if (match) return Number(match[1])
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      if (n > 0) return n
    }
  }
  return null
}

function bitsFromMethodName(method) {
  if (typeof method !== 'string') return null
  const m = method.trim().toLowerCase()
  if (!m) return null
  if (m === 'fp8' || m.includes('fp8') || m.includes('int8')) return 8
  if (
    m.includes('fp4') ||
    m.includes('nf4') ||
    m.includes('nvfp4') ||
    m.includes('int4') ||
    m === 'awq' ||
    m === 'gptq' ||
    m === 'gptqmodel'
  ) {
    return 4
  }
  const match = m.match(/(\d+)\s*bit/)
  if (match) return Number(match[1])
  return null
}

function bitsFromObjectFields(obj) {
  if (!isPlainObject(obj)) return null

  const from4 = bitsFromTruthyFlag(obj.load_in_4bit, 4)
  if (from4 != null) return from4
  const from8 = bitsFromTruthyFlag(obj.load_in_8bit, 8)
  if (from8 != null) return from8

  for (const key of [
    'bits',
    'num_bits',
    'weight_bits',
    'w_bit',
    'bits_per_weight',
    'n_bits',
  ]) {
    const bits = bitsFromNumericField(obj[key])
    if (bits != null) return bits
  }

  if (typeof obj.bnb_4bit_quant_type === 'string' && obj.bnb_4bit_quant_type) {
    return 4
  }

  return null
}

function collectBitCandidates(value, out, depth = 0) {
  if (depth > 6 || value == null) return
  if (Array.isArray(value)) {
    for (const item of value) collectBitCandidates(item, out, depth + 1)
    return
  }
  if (!isPlainObject(value)) return

  const direct = bitsFromObjectFields(value)
  if (direct != null) out.push(direct)

  for (const child of Object.values(value)) {
    collectBitCandidates(child, out, depth + 1)
  }
}

export function quantizationBitWidth(quantizationConfig) {
  if (quantizationConfig == null || !isPlainObject(quantizationConfig)) {
    return null
  }

  const method = quantizationConfig.quant_method
  const kwargs = isPlainObject(quantizationConfig.quant_kwargs)
    ? quantizationConfig.quant_kwargs
    : null

  const fromKwargs = bitsFromObjectFields(kwargs)
  if (fromKwargs != null) return fromKwargs

  const fromTop = bitsFromObjectFields(quantizationConfig)
  if (fromTop != null) return fromTop

  const fromMethod = bitsFromMethodName(method)
  if (fromMethod != null) return fromMethod

  const candidates = []
  collectBitCandidates(quantizationConfig, candidates)
  if (candidates.length > 0) return candidates[0]

  return null
}

export function modelComponents(model) {
  return isPlainObject(model?.components) ? model.components : null
}

export function modelLora(model) {
  return model?.lora ?? null
}

function stableJsonKey(value) {
  if (value == null) return 'null'
  try {
    return JSON.stringify(value)
  } catch {
    return 'null'
  }
}

function componentRepo(override) {
  if (!isPlainObject(override)) return ''
  const repo = override.repo ?? override.repository
  return typeof repo === 'string' ? repo.trim() : ''
}

function componentsToQuantizeSet(quantizationConfig) {
  const names = quantizationConfig?.components_to_quantize
  if (!Array.isArray(names)) return new Set()
  return new Set(
    names
      .filter((name) => typeof name === 'string')
      .map((name) => name.trim())
      .filter(Boolean),
  )
}

export function modelReplacedComponents(model) {
  const components = modelComponents(model)
  if (!components) return []
  const quant = modelQuantizationConfig(model)
  const toQuantize = componentsToQuantizeSet(quant)
  const bitLabel = formatBitLabel(quantizationBitWidth(quant))
  const rows = []
  for (const [rawName, override] of Object.entries(components)) {
    const name = typeof rawName === 'string' ? rawName.trim() : ''
    if (!name) continue
    const repo = componentRepo(override)
    if (!repo) continue
    rows.push({
      name,
      repo,
      quantBitLabel: toQuantize.has(name) ? bitLabel : '',
    })
  }
  return rows
}

export function formatMinVramLabel(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return ''
  return `>${Math.trunc(n)}GB`
}

export function quantizationBitLabel(quantizationConfig) {
  if (quantizationConfig == null || !isPlainObject(quantizationConfig)) {
    return 'full'
  }
  return formatBitLabel(quantizationBitWidth(quantizationConfig)) || 'full'
}

export function quantizationDisplayLabel(quantizationConfig) {
  if (quantizationConfig == null || !isPlainObject(quantizationConfig)) {
    return 'full'
  }
  const method =
    typeof quantizationConfig.quant_method === 'string'
      ? quantizationConfig.quant_method.trim()
      : ''
  const bitLabel = formatBitLabel(quantizationBitWidth(quantizationConfig))
  if (method && bitLabel) return `${method}-${bitLabel}`
  if (bitLabel) return bitLabel
  if (method) return method
  return 'full'
}

export function quantizationTagLabel(quantizationConfig) {
  return quantizationDisplayLabel(quantizationConfig)
}

export function stableQuantizationKey(quantizationConfig) {
  if (quantizationConfig == null) return 'null'
  try {
    return JSON.stringify(quantizationConfig)
  } catch {
    return 'null'
  }
}

function modelSelectionFields(value) {
  const ownedBy = normalizeOwnedBy(value?.owned_by)
  if (isProviderOwnedBy(ownedBy)) {
    return {
      id: String(value.id),
      owned_by: ownedBy,
      min_vram: 0,
      on_disk_node_count: 0,
      dtype: '',
      quantization_config: null,
      components: null,
      lora: null,
      loras: null,
    }
  }
  return {
    id: String(value.id),
    owned_by: ownedBy === 'crynux' ? 'crynux' : ownedBy || 'crynux',
    min_vram: Number(value.min_vram) || 0,
    on_disk_node_count: Number(value.on_disk_node_count) || 0,
    dtype: modelDtype(value),
    quantization_config: modelQuantizationConfig(value),
    components: modelComponents(value),
    lora: modelLora(value),
    loras: modelLoras(value),
  }
}

export function modelSelectionKey(model) {
  if (!model?.id) return ''
  if (model.isCustom) {
    return [
      'custom',
      String(model.id),
      modelDtype(model),
      stableQuantizationKey(modelQuantizationConfig(model)),
      stableJsonKey(modelComponents(model)),
      stableJsonKey(modelLora(model)),
      stableJsonKey(modelLoras(model)),
    ].join('\0')
  }
  if (isProviderModel(model)) {
    return ['provider', normalizeOwnedBy(model.owned_by), String(model.id)].join(
      '\0',
    )
  }
  return [
    'catalog',
    String(model.id),
    modelDtype(model),
    stableQuantizationKey(modelQuantizationConfig(model)),
    stableJsonKey(modelComponents(model)),
    stableJsonKey(modelLora(model)),
    stableJsonKey(modelLoras(model)),
  ].join('\0')
}

export function catalogToModelSelection(model) {
  return {
    ...modelSelectionFields({ ...model, id: String(model.id || '') }),
    isCustom: false,
  }
}

export function normalizeSelectedModel(value) {
  if (!isPlainObject(value) || typeof value.id !== 'string' || !value.id.trim()) {
    return null
  }
  return {
    ...modelSelectionFields(value),
    isCustom: Boolean(value.isCustom),
  }
}
