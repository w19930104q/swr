/**
 * @jest-environment @edge-runtime/jest-environment
 */
import {
  stableHash as hash,
  serialize,
  normalize,
  mergeConfigs
} from 'swr/_internal'

describe('Utils', () => {
  it('should normalize arguments correctly', async () => {
    const fetcher = () => {}
    const opts = { revalidateOnFocus: false }

    // Only the `key` argument is passed
    expect(normalize(['key'])).toEqual(['key', null, {}])

    // `key` and `null` as fetcher (no fetcher)
    expect(normalize(['key', null])).toEqual(['key', null, {}])

    // `key` and `fetcher`
    expect(normalize(['key', fetcher])).toEqual(['key', fetcher, {}])

    // `key` and `options`
    expect(normalize(['key', opts])).toEqual(['key', null, opts])

    // `key`, `null` as fetcher, and `options`
    expect(normalize(['key', null, opts])).toEqual(['key', null, opts])

    // `key`, `fetcher`, and `options`
    expect(normalize(['key', fetcher, opts])).toEqual(['key', fetcher, opts])
  })

  it('should hash arguments correctly', async () => {
    // Empty
    expect(serialize([])[0]).toEqual('')
    expect(serialize(null)[0]).toEqual('')
    expect(serialize('key')[0]).toEqual('key')

    // Different structures produce different identities (non-collision)
    expect(hash([1])).not.toEqual(hash([2]))
    expect(hash(['key'])).not.toEqual(hash([1]))
    expect(hash([false])).not.toEqual(hash([true]))
    expect(hash([null])).not.toEqual(hash(['null']))
    expect(hash([undefined])).not.toEqual(hash([null]))
    expect(hash([NaN])).not.toEqual(hash([undefined]))

    // Same structure produces same identity (stable)
    expect(hash([1])).toEqual(hash([1]))
    expect(hash(['key'])).toEqual(hash(['key']))

    // BigInt
    expect(hash([BigInt(1)])).toEqual(hash([BigInt(1)]))

    // Date
    const date = new Date()
    expect(hash([date])).toEqual(hash([date]))
    expect(hash([new Date(1234)])).toEqual(hash([new Date(1234)]))

    // Regex
    expect(hash([/regex/])).not.toEqual(hash([/other/]))

    // Symbol
    expect(hash([Symbol('key')])).toEqual(hash([Symbol('key')]))
    const symbol = Symbol('foo')
    expect(hash([symbol])).toEqual(hash([symbol]))

    // Set, Map, Buffer...
    const set = new Set()
    expect(hash([set])).not.toEqual(hash([new Set()]))
    expect(hash([set])).toEqual(hash([set]))
    const map = new Map()
    expect(hash([map])).not.toEqual(hash([new Map()]))
    expect(hash([map])).toEqual(hash([map]))
    const buffer = new ArrayBuffer(0)
    expect(hash([buffer])).not.toEqual(hash([new ArrayBuffer(0)]))
    expect(hash([buffer])).toEqual(hash([buffer]))

    // Serializable objects: structural identity
    expect(hash([{ x: 1 }])).toEqual(hash([{ x: 1 }]))
    expect(hash([{ x: 1 }])).not.toEqual(hash([{ x: 2 }]))
    expect(hash([{ '': 1 }])).toEqual(hash([{ '': 1 }]))
    expect(hash([{ x: { y: 2 } }])).toEqual(hash([{ x: { y: 2 } }]))
    expect(hash([[]])).toEqual(hash([[]]))

    // Circular
    const o: any = {}
    o.o = o
    expect(hash([o])).toEqual(hash([o]))
    expect(hash([o])).not.toEqual(hash([{}]))
    const a: any = []
    a.push(a)
    expect(hash([a])).toEqual(hash([a]))
    expect(hash([a])).not.toEqual(hash([[]]))
    const o2: any = {}
    const a2: any = [o2]
    o2.a = a2
    expect(hash([o2])).toEqual(hash([o2]))

    // Unserializable objects: different references get different identities
    expect(hash([() => {}])).not.toEqual(hash([() => {}]))
    expect(hash([class {}])).not.toEqual(hash([class {}]))
  })

  it('should always generate the same and stable hash', () => {
    // Multiple arguments produce stable identity
    const fn1 = () => {}
    expect(hash([fn1, 1, 'key', null, { x: 1 }])).toEqual(
      hash([fn1, 1, 'key', null, { x: 1 }])
    )

    // Object key order does not affect identity (keys are sorted)
    expect(hash([{ x: 1, y: 2, z: undefined }])).toEqual(
      hash([{ z: undefined, y: 2, x: 1 }])
    )
    // Both objects have same sorted keys (x,y,z) with same values → same identity
    expect(hash([{ x: 1, y: { a: 1, b: 2 }, z: undefined }])).toEqual(
      hash([{ z: undefined, x: 1, y: { b: 2, a: 1 } }])
    )
    // Different key sets produce different identities (z: undefined is a real key)
    expect(hash([{ x: 1, y: { a: 1, b: 2 }, z: undefined }])).not.toEqual(
      hash([{ y: { b: 2, a: 1 }, x: 1 }])
    )

    // Same reference produces same hash
    const f = () => {}
    expect(hash([f])).toEqual(hash([f]))
    expect(hash([() => {}])).not.toEqual(hash([() => {}]))

    // Different structures produce different identities
    expect(hash([1, 2])).not.toEqual(hash([2, 1]))
    expect(hash({ a: 1 })).not.toEqual(hash([{ a: 1 }]))

    // undefined values in objects are preserved (no silent skip)
    expect(hash({ a: undefined })).not.toEqual(hash({}))
    expect(hash({ a: undefined })).not.toEqual(hash({ a: 1 }))
  })

  it('should correctly merge configs', async () => {
    const a: any = { a: 1 },
      b: any = { b: 1 }

    // Should merge middleware
    expect(mergeConfigs({ use: [a] }, { use: [b] })).toEqual({ use: [a, b] })

    // Should merge fallback
    expect(mergeConfigs({ fallback: a }, { fallback: b })).toEqual({
      fallback: { a: 1, b: 1 }
    })

    // Should merge cache data and let the second config replace duplicate keys.
    expect(
      mergeConfigs({ cacheData: { a: 1, b: 1 } }, { cacheData: { a: 2, c: 2 } })
    ).toEqual({
      cacheData: { a: 2, b: 1, c: 2 }
    })
  })
})
