const { describe, it } = require ('node:test')
const assert = require ('node:assert/strict')
const { readFileSync } = require ('node:fs')
const { join } = require ('node:path')
const vm = require ('node:vm')

async function loadApp (found = true) {
  const requests = []
  let app
  const context = {
    createApp: component => ({ mount: () => app = component.setup() }),
    ref: value => ({ value }),
    reactive: value => value,
    document: { querySelector: () => ({ focus() {} }) },
    cds: { connect: { to: async () => ({
      GET: async (strings, ...values) => {
        const url = String.raw (strings, ...values)
        requests.push (url)
        return { data: url.startsWith('ListOfReviews') || !found ? [] : [{ text: 'review text' }] }
      },
      PUT: () => {},
    }) } },
  }
  const source = readFileSync (join(__dirname, '../app/vue/app.js'), 'utf8')
    .replace (/^import .*\n/gm, '')
  await vm.runInNewContext (`(async () => { ${source} })()`, context)
  requests.length = 0 // discard the initial fetch on mount
  return { app, requests }
}

describe ('Vue review URLs', () => {
  it ('encodes the search term as a single query value', async () => {
    const { app, requests } = await loadApp()
    const pattern = 'fiction & $top=1 # / % café'
    await app.fetch (pattern)
    const url = new URL (requests[0], 'http://localhost/')
    assert.equal (url.searchParams.get('$search'), pattern)
    assert.deepEqual ([...url.searchParams.keys()], ['$search'])
    assert.equal (url.hash, '')
    await app.fetch ('')
    assert.equal (requests[1], 'ListOfReviews')
  })

  it ('encodes and escapes subject and reviewer in the lookup filter', async () => {
    const { app, requests } = await loadApp()
    const subject = "book/1?other=2#% café' or 1 eq 1"
    const reviewer = "user/name?role=admin#%'"
    app.reviews.value = [{ subject, reviewer }]
    await app.edit (0)
    const url = new URL (requests[0], 'http://localhost/')
    assert.equal (url.pathname, '/Reviews')
    assert.equal (url.searchParams.get('$select'), 'text')
    assert.equal (url.searchParams.get('$filter'), "subject eq 'book/1?other=2#% café'' or 1 eq 1' and reviewer eq 'user/name?role=admin#%'''")
    assert.deepEqual ([...url.searchParams.keys()], ['$select', '$filter'])
    assert.equal (url.hash, '')
    assert.equal (app.review.value.text, 'review text')
  })

  it ('safely handles dot-only keys', async () => {
    for (const [subject, reviewer] of [['..', 'alice'], ['book', '.']]) {
      const { app, requests } = await loadApp()
      app.reviews.value = [{ subject, reviewer }]
      await app.edit (0)
      const url = new URL (requests[0], 'http://localhost/')
      assert.equal (url.pathname, '/Reviews')
      assert.equal (url.searchParams.get('$filter'), `subject eq '${subject}' and reviewer eq '${reviewer}'`)
    }
  })

  it ('reports a review that no longer exists', async () => {
    const { app } = await loadApp (false)
    app.reviews.value = [{ subject: 'book', reviewer: 'alice' }]
    await app.edit (0)
    assert.equal (app.message.failed, 'Review not found')
  })
})
