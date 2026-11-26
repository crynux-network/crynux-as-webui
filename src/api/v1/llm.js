import BaseAPI from '../base-api'
import v1 from './v1'

class LlmAPI extends BaseAPI {
  getBillingConfig() {
    return v1.get('/llm/billing_config')
  }

  getPricingExamples() {
    return v1.get('/llm/pricing_examples')
  }

  getImagePricingExamples() {
    return v1.get('/llm/image_pricing_examples')
  }

  getVideoPricingExamples() {
    return v1.get('/llm/video_pricing_examples')
  }
}

export const llmAPI = new LlmAPI()
