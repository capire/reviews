process.env.cds_requires_messaging_kind = 'local-messaging'
const cds = require ('@sap/cds')
const { GET, defaults } = cds.test (__dirname+'/..')
const assert = require ('node:assert/strict')

defaults.auth = { username: 'alice' }

describe ('review REST keys', () => {
  it ('retrieves a review with ordinary keys', async () => {
    await cds.db.run (INSERT.into('sap.capire.reviews.Reviews').entries({
      subject: 'simple', reviewer: 'normal', rating: 5, text: 'review text',
    }))
    const { data } = await GET ('/rest/reviews/Reviews/simple/normal/text/$value')
    assert.equal (data.text, 'review text')
  })

  it ('retrieves a review whose keys contain URL delimiters', async () => {
    for (const subject of ['book/1', 'book?1', 'book#1', 'book%1', 'book café', "book' or 1 eq 1", '..']) {
      const reviewer = "user/name?role=admin#%'"
      await cds.db.run (INSERT.into('sap.capire.reviews.Reviews').entries({
        subject, reviewer, rating: 5, text: 'review text',
      }))
      const quote = value => `'${value.replace(/'/g, "''")}'`
      const filter = `subject eq ${quote(subject)} and reviewer eq ${quote(reviewer)}`
      const { data } = await GET (`/rest/reviews/Reviews?$select=text&$filter=${encodeURIComponent(filter)}`)
      assert.equal (data.length, 1, subject)
      assert.equal (data[0].text, 'review text', subject)
    }
  })
})
