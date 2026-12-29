import { describe, expect, it } from 'vitest'
import { mentions, nick, saysKind, short } from '../src/shared/resume/company'

const said = (text: string, company: string): string[] => mentions(text, company).map((m) => m.said)

describe('what a company is called for short', () => {
  it('is the name before what kind of firm it is', () => {
    for (const [company, name] of [
      ['Marlow International', 'Marlow'],
      ['Silver Birch Medical Center', 'Silver Birch'],
      ['The Northwind Group', 'Northwind'],
      ['NORTHWIND FOODS', 'NORTHWIND'],
      ['Brightwell Health System', 'Brightwell'],
      ['Harbor House', 'Harbor'],
      ['University of Westbrook', 'Westbrook'],
      ['Alder & Co', 'Alder'],
      ['Acme Technologies (India) Pvt. Ltd.', 'Acme'],
      ['Marlow Hospitality Group', 'Marlow'],
      ['Copperleaf Infotech Pvt Ltd', 'Copperleaf']
    ])
      expect(nick(company), company).toBe(name)
  })
  it('is nothing when it would be a word, a town, or all of it', () => {
    for (const company of ['Alder & Finch', 'Acme', 'First National Bank', 'Boston Medical Center', 'University of Michigan', 'American Airlines', 'General Motors', 'Bank of India', 'New York University', 'Target', 'Community Health Partners', 'IBM Software']) expect(nick(company), company).toBeNull()
    expect(short('Alder & Co')).toBe('Alder & Co')
    expect(short('Harbor House Pvt. Ltd.')).toBe('Harbor House')
  })
  it('knows a firm by its name', () => {
    for (const firm of ['Harbor House', 'Copper Kettle Foods', 'Willow Bank', 'Hiring Team']) expect(saysKind(firm), firm).toBe(true)
    for (const person of ['Ana Ruiz', 'Tom Beck']) expect(saysKind(person), person).toBe(false)
  })
})

describe('where a text names a company', () => {
  it('finds the full name and the short one', () => {
    expect(said('I like Marlow International. I have stayed at Marlow hotels, and what Marlow does.', 'Marlow International')).toEqual(['Marlow International', 'Marlow', 'Marlow'])
    expect(said('Northwind Foods buys here. NORTHWIND FOODS too.', 'NORTHWIND FOODS')).toEqual(['Northwind Foods', 'NORTHWIND FOODS'])
    expect(said('With Marlow Hotels I would grow.', 'Marlow International')).toEqual(['Marlow Hotels'])
    expect(said('At Acme, Inc. people come first. Acme grew.', 'Acme, Inc.')).toEqual(['Acme, Inc.', 'Acme'])
  })
  it('finds it however people type it', () => {
    for (const [company, typed] of [
      ["Rosie's Diner", 'Rosie’s Diner'],
      ['Rosie’s Diner', "Rosie's Diner"],
      ["Rosie's", 'Rosies'],
      ['Holt & Baker', 'Holt and Baker'],
      ['Holt and Baker', 'Holt & Baker'],
      ["St. Mary's Hospital", 'St Mary’s Hospital'],
      ["St Mary's Hospital", "Saint Mary's Hospital"],
      ['Mt. Alder Lodge', 'Mount Alder Lodge'],
      ['The Alder Room', 'the Alder Room'],
      ['The Alder Room', 'Alder Room']
    ])
      expect(said(`I would like to work at ${typed}.`, company), `${company} as ${typed}`).toEqual([typed])
    expect(said('The alder room is dark.', 'The Alder Room')).toEqual([])
  })
  it('leaves other names and plain words alone', () => {
    expect(said('I live in Cedar Rapids. Ask Tom Cedar. The cedar trees are old.', 'Cedar Clinic')).toEqual([])
    expect(said('Ramping up. The rampart held. I ramp things up.', 'Ramp')).toEqual([])
    expect(said('My first job was in retail.', 'First Retail')).toEqual([])
    expect(said('I ran the eBay shop.', 'eBay')).toEqual(['eBay'])
  })
})
