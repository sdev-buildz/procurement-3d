import { describe, expect, it } from 'vitest'
import {
  assistantReplyExample,
  createProposalGhosts,
} from './assistant/assistantReply'
import { createLayoutHistory, layoutHistoryReducer } from './hooks/useHistory'
import { findRuleViolations } from './hooks/useViolations'
import { getDefaultItemLabel, getEquipment, type LayoutItem } from './items'
import { constrainPosition, initialLayout as items, snapToGrid } from './layout'

describe('layout helpers', () => {
  it('starts with only the tyre curing machine', () => {
    expect(items).toHaveLength(1)
    expect(items[0]?.item.name).toBe('tyreCuring')
  })

  it('uses an empty model url for primitive catalog items', () => {
    expect(getEquipment('drive').models[0]?.url).toBe('')
    expect(getEquipment('cabinet').models[0]?.url).toBe('')
    expect(getEquipment('panel').models[0]?.url).toBe('')
    expect(getEquipment('tyreCuring').models[0]?.url).toBe('')
  })

  it('creates a unique numbered default label for each equipment type', () => {
    const drive = getEquipment('drive')
    expect(getDefaultItemLabel(drive, items)).toBe('drive 1')
    expect(
      getDefaultItemLabel(drive, [
        ...items,
        { ...items[0]!, item: drive, label: 'drive 1' },
      ])
    ).toBe('drive 2')
    expect(getDefaultItemLabel(getEquipment('cabinet'), items)).toBe(
      'cabinet 1'
    )
  })

  it('snaps positions to half-meter cells and keeps equipment inside the room', () => {
    expect(snapToGrid(1.24)).toBe(1)
    expect(constrainPosition(items[0]!, 20, -20)).toEqual({ x: 8.5, z: -5 })
  })

  it('reports pairs with less than 0.6 meters between their boundaries', () => {
    const violations = findRuleViolations(items)
    expect(violations).toHaveLength(0)

    const drive = {
      id: 'drive-test',
      item: getEquipment('drive'),
      label: 'drive 1',
      x: 0,
      z: 0,
      rotation: 0,
    }
    const cabinet = {
      id: 'cabinet-test',
      item: getEquipment('cabinet'),
      label: 'cabinet 1',
      x: 1.5,
      z: 0,
      rotation: 0,
    }
    const driveAndCabinet = [drive, cabinet]
    expect(findRuleViolations(driveAndCabinet)[0]?.distance).toBe(0.5)
    expect(
      findRuleViolations([
        driveAndCabinet[0]!,
        { ...driveAndCabinet[1]!, x: 1.6 },
      ])
    ).toHaveLength(0)

    const diagonalPair = [drive, { ...cabinet, x: 1.4, z: 1.2 }]
    expect(findRuleViolations(diagonalPair)[0]?.distance).toBeCloseTo(
      Math.sqrt(0.32)
    )
  })

  it('uses the rotated equipment footprints when measuring clearance', () => {
    const rotatedPair: LayoutItem[] = [
      {
        id: 'panel-test',
        item: getEquipment('panel'),
        label: 'panel 1',
        x: 0,
        z: 0,
        rotation: 0,
      },
      {
        id: 'cabinet-test',
        item: getEquipment('cabinet'),
        label: 'cabinet 1',
        x: 0,
        z: 1.35,
        rotation: 90,
      },
    ]

    expect(findRuleViolations(rotatedPair)[0]?.distance).toBeCloseTo(0.5)
  })
})

describe('layout history', () => {
  it('undoes and redoes edits and clears redo after a new edit', () => {
    const changed: LayoutItem[] = [
      ...items,
      {
        id: 'panel-2',
        item: getEquipment('panel'),
        label: 'panel 2',
        x: 2,
        z: 2,
        rotation: 0,
      },
    ]
    const committed = layoutHistoryReducer(createLayoutHistory(items), {
      type: 'commit',
      items: changed,
    })

    const undone = layoutHistoryReducer(committed, { type: 'undo' })
    const redone = layoutHistoryReducer(undone, { type: 'redo' })
    const branched = layoutHistoryReducer(undone, { type: 'commit', items: [] })

    expect(undone.present).toBe(items)
    expect(redone.present).toBe(changed)
    expect(branched.future).toEqual([])
  })
})

describe('assistant response contract', () => {
  it('provides a JSON-serializable example with an explicit proposed edit', () => {
    const response: unknown = JSON.parse(JSON.stringify(assistantReplyExample))

    expect(response).toEqual(assistantReplyExample)
  })

  it('creates previews for multiple existing items in one proposal', () => {
    const secondItem: LayoutItem = {
      id: 'drive-test',
      item: getEquipment('drive'),
      label: 'drive 1',
      x: -2,
      z: -1,
      rotation: 0,
    }
    const layout = [...items, secondItem]
    const ghosts = createProposalGhosts(layout, [
      { id: items[0]!.id, x: 2, z: 1, rotation: 90 },
      { id: secondItem.id, x: -2, z: -1, rotation: 0 },
    ])

    expect(ghosts).toEqual([
      { ...items[0]!, x: 2, z: 1, rotation: 90 },
      secondItem,
    ])
  })

  it('rejects proposals with missing or repeated item IDs', () => {
    expect(
      createProposalGhosts(items, [
        { id: 'missing-item', x: 2, z: 1, rotation: 90 },
      ])
    ).toBeNull()
    expect(
      createProposalGhosts(items, [
        { id: items[0]!.id, x: 2, z: 1, rotation: 90 },
        { id: items[0]!.id, x: -2, z: -1, rotation: 0 },
      ])
    ).toBeNull()
  })
})
