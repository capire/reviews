process.env.cds_requires_messaging_kind = 'local-messaging'
const cds = require ('@sap/cds')
const { GET, POST, PATCH, defaults } = cds.test (__dirname+'/..')
const assert = require ('node:assert/strict')

defaults.auth = { username: 'alice' }
const reviews = '/odata/v4/reviews/Reviews'
const review = subject => `${reviews}(subject='${subject}',reviewer='alice')`

describe ('review helpfulness counter', () => {
  it ('is read-only when the service is embedded', async () => {
    const model = await cds.load ('index.cds')
    assert.equal (model.definitions['ReviewsService.Reviews'].elements.liked['@readonly'], true)
  })

  it ('ignores liked on creation', async () => {
    await POST (reviews, { subject: 'create-counter', rating: 5, liked: 999 })
    const { data } = await GET (review('create-counter'))
    assert.equal (data.liked, 0)
  })

  it ('ignores liked on update while retaining server-maintained values', async () => {
    await POST (reviews, { subject: 'update-counter', rating: 5 })
    await cds.db.run (UPDATE('ReviewsService.Reviews').set({ liked: 3 }).where({ subject: 'update-counter', reviewer: 'alice' }))
    await PATCH (review('update-counter'), { title: 'Updated', liked: 999 })
    const { data } = await GET (review('update-counter'))
    assert.equal (data.title, 'Updated')
    assert.equal (data.liked, 3)
  })
})
