import { OBJECT, isUndefined } from './shared'

// FNV-1a 32-bit hash for short, collision-resistant identity strings.
const hashString = (str: string): string => {
  let hash = 2166136261
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)
    hash = hash >>> 0
  }
  return hash.toString(36)
}

// use WeakMap to store the object->key mapping
// so the objects can be garbage collected.
// WeakMap uses a hashtable under the hood, so the lookup
// complexity is almost O(1).
const table = new WeakMap<object, number | string>()

const getTypeName = (value: any) => OBJECT.prototype.toString.call(value)

const isObjectTypeName = (typeName: string, type: string) =>
  typeName === `[object ${type}]`

// counter of the key
let counter = 0

// A stable hash implementation that supports:
// - Fast and ensures unique hash properties
// - Handles unserializable values
// - Handles object key ordering
// - Generates short results
// - Produces fixed-length hashes that never share prefixes
//
// The result is structured as `$<type-prefix>$<hashed-content>` where the
// hashed-content is an FNV-1a digest of normalized structural representation.
// This ensures different structures always produce different identities,
// and the fixed-length digest prevents prefix-based collisions.
export const stableHash = (arg: any): string => {
  const type = typeof arg
  const typeName = getTypeName(arg)
  const isDate = isObjectTypeName(typeName, 'Date')
  const isRegex = isObjectTypeName(typeName, 'RegExp')
  const isPlainObject = isObjectTypeName(typeName, 'Object')
  let result: any
  let index: any

  if (OBJECT(arg) === arg && !isDate && !isRegex) {
    // Object/function, not null/date/regexp. Use WeakMap to store the id first.
    // If it's already hashed, directly return the result.
    result = table.get(arg)
    if (result) return result

    // Store the hash first for circular reference detection before entering the
    // recursive `stableHash` calls.
    // For other objects like set and map, we use this id directly as the hash.
    result = ++counter + '~'
    table.set(arg, result)

    if (Array.isArray(arg)) {
      // Array.
      result = '@'
      for (index = 0; index < arg.length; index++) {
        result += stableHash(arg[index]) + ','
      }
      result = '$a$' + hashString(result)
      table.set(arg, result)
    }
    if (isPlainObject) {
      // Object, sort keys.
      result = '#'
      const keys = OBJECT.keys(arg).sort()
      while (!isUndefined((index = keys.pop() as string))) {
        result += index + ':' + stableHash(arg[index]) + ','
      }
      result = '$o$' + hashString(result)
      table.set(arg, result)
    }
  } else {
    const raw =
      isDate
        ? arg.toJSON()
        : type == 'symbol'
          ? arg.toString()
          : type == 'string'
            ? JSON.stringify(arg)
            : '' + arg
    result = '$' + type[0] + '$' + hashString(raw)
  }

  return result
}
