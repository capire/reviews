import { createApp, ref, reactive } from 'vue'
import cds from './cap.js'

const { GET, PUT } = await cds.connect.to ('/rest/reviews/')
createApp ({ setup() {

  const $ = sel => document.querySelector(sel)
  const reviews = ref([])
  const review = ref({
    /** The reviewed subject, e.g. a book */  subject: '',
    /** The reviewer */                       reviewer: '',
    /** The review text */                    text: '',
    /** The review rating */                  rating: 0,
  })

  const message = reactive({
    succeeded: undefined,
    failed: undefined,
    reset() { this.succeeded = this.failed = undefined }
  })

  return {
    reviews, review, message, Ratings: {
      5: '★★★★★',
      4: '★★★★☆',
      3: '★★★☆☆',
      2: '★★☆☆☆',
      1: '★☆☆☆☆',
    },
    at: date => date && new Date(date).toDateString(),

    async fetch (pattern) {
      const { data } = await GET `ListOfReviews${pattern ? `?$search=${encodeURIComponent(pattern)}` : ''}`
      reviews.value = data
      review.value = undefined
      $('input#search').focus()
    },

    async edit (index) {
      if (index !== undefined) {
        review.value = reviews.value [index]
        const { subject, reviewer } = review.value
        // REST path keys do not reliably support encoded slashes.
        const quote = value => `'${value.replace(/'/g, "''")}'`
        const filter = `subject eq ${quote(subject)} and reviewer eq ${quote(reviewer)}`
        const { data } = await GET `Reviews?$select=text&$filter=${encodeURIComponent(filter)}`
        if (!data.length) { message.failed = 'Review not found'; return }
        review.value.text = data[0].text
      } else {
        review.value = {}
        setTimeout (()=> $('form > input').focus(), 111)
      }
      message.reset()
    },

    submit: ()=> PUT (`Reviews`, review.value)
    .then (()=> message.succeeded = 'Your review was submitted. Thanks.')
    .catch (e => message.failed = e.response.data.error.message)
  }

}}) .mount("#app") .fetch()
