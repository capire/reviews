process.env.cds_requires_messaging_kind = 'local-messaging'
process.env.cds_requires_queue_kind = 'in-memory-queue'
process.env.cds_requires_scheduling = 'false'
const cds = require ('@sap/cds')
const server = cds.test ('serve', 'index.cds', '--in-memory').in (__dirname+'/..')
cds.env.requires.auth.restrict_all_services = true
const assert = require ('node:assert/strict')

const reviews = '/odata/v4/reviews/Reviews'
const review = (subject, reviewer) => `${reviews}(subject='${subject}',reviewer='${reviewer}')`
const request = (method, path, user, body) => fetch (server.url + path, {
  method,
  headers: {
    ...(user && { authorization: 'Basic '+Buffer.from(user+':').toString('base64') }),
    ...(body && { 'content-type': 'application/json' }),
  },
  ...(body && { body: JSON.stringify(body) }),
})

describe ('embedded review authorization', () => {
  it ('includes the same restrictions for the entrypoint and direct service imports', async () => {
    const standalone = await cds.load ('srv')
    for (const source of ['index.cds', 'srv/reviews-service.cds']) {
      const embedded = await cds.load (source)
      for (const [name, annotation] of [
        ['ReviewsService', '@requires'],
        ['ReviewsService.Reviews', '@restrict'],
        ['ReviewsService.like', '@requires'],
        ['ReviewsService.unlike', '@requires'],
      ]) {
        assert.ok (standalone.definitions[name][annotation], `${name}: ${annotation}`)
        assert.deepEqual (embedded.definitions[name][annotation], standalone.definitions[name][annotation], `${source}: ${name}`)
      }
    }
  })

  it ('allows public reads while restricting writes and actions', async () => {
    assert.equal ((await request('GET', reviews)).status, 200)
    assert.equal ((await request('POST', reviews, null, { subject: 'anonymous', rating: 5 })).status, 401)
    for (const action of ['like', 'unlike']) {
      assert.equal ((await request('POST', `/odata/v4/reviews/${action}`, null, { review: { subject: 'auth', reviewer: 'bob' } })).status, 401)
    }
    assert.equal ((await request('POST', reviews, 'bob', { subject: 'auth', rating: 5 })).status, 201)
    assert.equal ((await request('PATCH', review('auth', 'bob'), 'fred', { title: 'Not mine' })).status, 403)
    assert.equal ((await request('PATCH', review('auth', 'bob'), 'bob', { title: 'Mine' })).status, 200)
    assert.equal ((await request('DELETE', review('auth', 'bob'), 'bob')).status, 403)
    assert.equal ((await request('DELETE', review('auth', 'bob'), 'alice')).status, 204)
  })

  it ('emits an empty average after deleting the last review', async () => {
    const events = []
    cds.services.ReviewsService.on ('AverageRatings.Changed', msg => { events.push (msg.data) })
    assert.equal ((await request('POST', reviews, 'alice', { subject: 'average', rating: 5 })).status, 201)
    assert.equal ((await request('POST', reviews, 'bob', { subject: 'average', rating: 3 })).status, 201)
    assert.equal ((await request('DELETE', review('average', 'bob'), 'alice')).status, 204)
    assert.deepEqual (events.at(-1), { subject: 'average', rating: 5, reviews: 1 })
    assert.equal ((await request('DELETE', review('average', 'alice'), 'alice')).status, 204)
    assert.equal ((await request('GET', review('average', 'alice'))).status, 404)
    assert.deepEqual (events.at(-1), { subject: 'average', rating: null, reviews: 0 })
  })
})
