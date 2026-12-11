export function isRetiredAgnesModel(id: unknown): boolean {
  return typeof id === 'string' && /agnes/i.test(id)
}

export function withoutRetiredModels<T>(models: T[]): T[] {
  return models.filter(model => {
    const id = model && typeof model === 'object' && 'id' in model ? model.id : model
    return !isRetiredAgnesModel(id)
  })
}
