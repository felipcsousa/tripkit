export interface GenerateInstallmentsInput {
  totalCents: number
  depositCents: number
  installmentCount: number
  firstDueDate: Date
  today: Date
}

export interface GeneratedInstallment {
  position: number
  dueDate: Date
  amountCents: number
}

function addMonthsClamped(date: Date, months: number): Date {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  const targetMonth = d.getUTCMonth() + months
  d.setUTCMonth(targetMonth)
  if (d.getUTCMonth() !== ((targetMonth % 12) + 12) % 12) {
    d.setUTCDate(0)
  }
  return d
}

export function generateInstallments(input: GenerateInstallmentsInput): GeneratedInstallment[] {
  const { totalCents, depositCents, installmentCount, firstDueDate, today } = input

  if (totalCents <= 0) {
    throw new Error("totalCents deve ser positivo.")
  }
  if (depositCents < 0) {
    throw new Error("depositCents não pode ser negativo.")
  }
  if (depositCents > totalCents) {
    throw new Error("depositCents não pode exceder totalCents.")
  }
  if (installmentCount < 1) {
    throw new Error("installmentCount deve ser >= 1.")
  }

  if (installmentCount === 1) {
    return [
      {
        position: 1,
        dueDate: depositCents === totalCents ? today : firstDueDate,
        amountCents: totalCents,
      },
    ]
  }

  if (depositCents === 0) {
    const base = Math.floor(totalCents / installmentCount)
    const remainder = totalCents - base * installmentCount
    const result: GeneratedInstallment[] = []
    for (let i = 0; i < installmentCount; i++) {
      const isLast = i === installmentCount - 1
      result.push({
        position: i + 1,
        dueDate: i === 0 ? today : addMonthsClamped(firstDueDate, i - 1),
        amountCents: isLast ? base + remainder : base,
      })
    }
    return result
  }

  const remaining = totalCents - depositCents
  const trailing = installmentCount - 1
  const base = Math.floor(remaining / trailing)
  const remainder = remaining - base * trailing
  const result: GeneratedInstallment[] = [
    {
      position: 1,
      dueDate: today,
      amountCents: depositCents,
    },
  ]
  for (let i = 0; i < trailing; i++) {
    const isLast = i === trailing - 1
    result.push({
      position: i + 2,
      dueDate: addMonthsClamped(firstDueDate, i),
      amountCents: isLast ? base + remainder : base,
    })
  }
  return result
}
