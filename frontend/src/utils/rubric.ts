export const dimensions = [
  {
    label: 'Correctness',
    weight: 40,
    key: 'correctness',
    hint: 'Does the solution meet the requirements and produce the right result?',
  },
  {
    label: 'Technical depth',
    weight: 25,
    key: 'technical_depth',
    hint: 'Can you explain why the approach works and what it costs?',
  },
  {
    label: 'Edge cases',
    weight: 20,
    key: 'edge_cases',
    hint: 'What happens with empty inputs, failed requests or concurrent updates?',
  },
  {
    label: 'Communication',
    weight: 15,
    key: 'communication',
    hint: 'Can someone follow your assumptions and decisions step by step?',
  },
] as const
