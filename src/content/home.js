export const navLinks = [
  { label: 'Crynux', href: 'https://crynux.io' },
  { label: 'Docs', href: 'https://docs.crynux.io' },
  { label: 'Portal', href: 'https://portal.crynux.io' },
]

export const socialLinks = [
  { label: 'GitHub', href: 'https://github.com/crynux-network' },
  { label: 'Discord', href: 'https://discord.gg/Ug2AHUbrrm' },
  { label: 'X', href: 'https://x.com/crynuxio' },
]

export const serviceTabs = [
  {
    id: 'video',
    label: 'Video',
    title: 'Video Generation at Scale',
    points: [
      {
        title: 'One API, All Models',
        body: 'Run the leading open video models through one API — Wan 2.2, HunyuanVideo, LTX-Video, CogVideoX, and more. Use the same request format for every model; change only the model name to switch.',
      },
      {
        title: 'Parallel Generation at Scale',
        body: 'Fan out many video jobs in one go and run them across the GPU pool in parallel — generate a batch of clips without waiting on a single machine.',
      },
      {
        title: 'Components and Quantization',
        body: 'Swap transformers, VAEs, and text encoders, attach community Video LoRAs, and use quantization such as bitsandbytes NF4 or GGUF to fit large models onto more GPUs.',
      },
    ],
    language: 'python',
    code: `API = "https://YOUR_CRYNUX_AS_URL"
HEADERS = {"Authorization": "Bearer YOUR_API_KEY"}

# Create returns immediately — the job runs on the GPU pool
task_id = requests.post(f"{API}/inference_tasks", headers=HEADERS, json={
    "task_type": 3,
    "task_args": json.dumps({
        "base_model": {"name": "Wan-AI/Wan2.2-T2V-A14B-Diffusers"},
        "prompt": "a red fox running through deep snow",
        # Community components, LoRAs, and quantization
        "components": {"transformer": {"repo": "org/finetuned-wan"}},
        "loras": [{"model": "org/cinematic-lora"}],
        "quantization_config": {
            "quant_method": "bitsandbytes",
            "load_in_4bit": True,
        },
    }),
}).json()["data"]["id"]

# Poll until the job finishes
while True:
    status = requests.get(
        f"{API}/inference_tasks/{task_id}",
        headers=HEADERS,
    ).json()["data"]["status"]
    if status in ("success", "failed"):
        break
    time.sleep(5)

# Download the MP4
mp4 = requests.get(f"{API}/inference_tasks/{task_id}/video", headers=HEADERS)
open(f"{task_id}.mp4", "wb").write(mp4.content)`,
  },
  {
    id: 'image',
    label: 'Image',
    title: 'OpenAI-Compatible Image API',
    points: [
      {
        title: 'OpenAI-Compatible API',
        body: 'Create and edit images with the familiar OpenAI Images generations and edits APIs. Use the official OpenAI Python library with only a Crynux base URL and API key.',
      },
      {
        title: 'One API, All Models',
        body: 'Call OpenAI, Google, and Hugging Face open-source image models through the same OpenAI-compatible API, including models such as Qwen/Qwen-Image-2.1.',
      },
      {
        title: 'Components and Quantization',
        body: 'Swap pipeline components such as transformers, text encoders, VAEs, and LoRAs with community customizations. Quantization options such as GGUF and bitsandbytes help fit large models onto more GPUs.',
      },
    ],
    language: 'python',
    code: `from openai import OpenAI

client = OpenAI(
    base_url="https://YOUR_CRYNUX_AS_URL",
    api_key="YOUR_API_KEY",
    timeout=300,
    max_retries=1,
)

# Generations
result = client.images.generate(
    model="Qwen/Qwen-Image-2.1",
    prompt="a cinematic photo of a red fox in a snowy forest",
    size="1024x1024",
    response_format="b64_json",
)

# Edits
with open("input.png", "rb") as image_file:
    result = client.images.edit(
        model="Qwen/Qwen-Image-2.1",
        image=image_file,
        prompt="Change the background to a snowy mountain landscape",
        size="1024x1024",
        response_format="b64_json",
    )`,
  },
  {
    id: 'llm',
    label: 'LLM',
    title: 'OpenAI-Compatible LLM API',
    points: [
      {
        title: 'Seamless Integration',
        body: 'Integrate powerful LLMs with minimal effort using the familiar OpenAI library.',
      },
      {
        title: 'One API, All Models',
        body: 'Call OpenAI, Anthropic, Google, and Hugging Face open-source models through the same OpenAI-compatible API.',
      },
      {
        title: 'Async Multi-Task Processing',
        body: 'Run long-running and high-concurrency workloads asynchronously with the OpenAI Responses API.',
      },
    ],
    language: 'python',
    code: `from openai import OpenAI

client = OpenAI(
    base_url="https://YOUR_CRYNUX_AS_URL",
    api_key="YOUR_API_KEY",
    timeout=180,
    max_retries=1,
)

res = client.chat.completions.create(
    model="Qwen/Qwen2.5-7B",
    messages=[
        {
            "role": "user",
            "content": "What is the capital of France?",
        },
    ],
    stream=False
)

print(res)`,
  },
  {
    id: 'training',
    label: 'Training',
    title: 'Image Model Customization',
    points: [
      {
        title: 'LoRA Fine-Tuning',
        body: 'Efficiently create specialized models using Low-Rank Adaptation (LoRA). Fine-tune any compatible base model on the network with your own dataset to achieve unique styles and subjects.',
      },
      {
        title: 'Distributed Training Network',
        body: 'Leverage a global network of distributed GPUs for your training tasks. Our platform makes model customization accessible and scalable, without the need for dedicated high-end hardware.',
      },
      {
        title: 'Full Model Ownership',
        body: 'You retain complete ownership and control over your trained LoRA models. Download and deploy them anywhere, without restrictions.',
      },
    ],
    language: 'json',
    code: `{
    "model": {
        "name": "runwayml/stable-diffusion-v1-5",
        "revision": "main"
    },
    "dataset": {
        "name": "lambdalabs/naruto-blip-captions",
        "image_column": "image",
        "caption_column": "text"
    },
    "validation": {
        "num_images": 4
    },
    "train_args": {
        "learning_rate": "1e-4",
        "batch_size": 1,
        "gradient_accumulation_steps": 4,
        "num_train_steps": 100,
        "max_train_steps": 15000
    },
    "lora": {
        "rank": 4,
        "init_lora_weights": "gaussian",
        "target_modules": ["to_k", "to_q", "to_v", "to_out.0"]
    },
    "transforms": {
        "center_crop": true,
        "random_flip": true
    },
    "dataloader_num_workers": 2,
    "mixed_precision": "fp16",
    "seed": 1337,
    "checkpoint": null,
    "version": "2.1.0"
}`,
  },
]

export const usageScenes = [
  {
    id: 'ai_native',
    label: 'MCP tools for desktop AI',
    title: 'Create\u00A0Videos\u00A0and\u00A0Images Directly\u00A0in\u00A0Your\u00A0Desktop\u00A0AI\u00A0App',
    points: [
      {
        title: 'MCP tools for seamless integration',
        body: 'Connect your desktop AI app to Crynux over MCP — paste a few lines of config, then start creating right away.',
      },
      {
        title: 'Built-in guides',
        body: 'Built-in guides teach your AI how to pick models and control generation parameters, so you never have to manage those details.',
      },
      {
        title: 'Works with mainstream desktop AI apps',
        body: 'Use Claude Desktop, ChatGPT, and other everyday AI apps that support MCP.',
      },
      {
        title: 'Lower cost for video and image',
        body: 'Generate videos and images at a lower cost on the decentralized GPU network of Crynux.',
      },
    ],
    visual: {
      type: 'image',
      src: '/home/claude-desktop-mcp-crynux.webp',
      alt: 'Claude Desktop chat calling Crynux MCP tools to generate a mountain sunrise video',
      wide: true,
      windowChrome: true,
    },
  },
  {
    id: 'drop_in',
    label: 'Cheaper OpenAI-compatible endpoint',
    title: 'OpenAI\u2011Compatible Chat\u00A0&\u00A0Image\u00A0Endpoint',
    points: [
      {
        title: 'Switch Endpoint in One Line',
        body: 'Keep your existing OpenAI-compatible client. Replace only the Base URL and API key, then keep calling models the same way.',
      },
      {
        title: 'Same Models, Much Cheaper',
        body: 'Use the same models from OpenAI, Anthropic, and Google — at a lower cost, thanks to spare quota shared by other users.',
      },
      {
        title: 'More Open-Source Models, No Extra Setup',
        body: 'Call popular open-source models through the same endpoint — Qwen, DeepSeek, Llama, and more.',
      },
    ],
    visual: {
      type: 'image',
      src: '/home/claude-desktop-gateway-crynux.webp',
      alt: 'Claude Desktop Configure third-party inference with Crynux Gateway base URL highlighted',
      wide: true,
      showProviders: true,
    },
  },
  {
    id: 'developer',
    label: 'Full APIs for developers',
    title: '',
    points: [],
    visual: {
      type: 'developer',
      tabs: serviceTabs,
    },
  },
]

export const spareQuotaSharing = {
  title: 'Spare Provider Quota Sharing',
  intro:
    'One marketplace for spare provider quota: cheaper calls for API users, and CNX earnings for people who share unused subscription keys.',
  audiences: [
    {
      role: 'For API users',
      title: 'Lower Prices',
      body: 'Call OpenAI, Anthropic, Google, and Hugging Face open-source models through the same OpenAI-compatible API, at lower cost.',
    },
    {
      role: 'For key owners',
      title: 'Earn from Spare Quota',
      body: 'Upload unused monthly subscription keys from OpenAI, Anthropic, or Google. When others run calls through your keys, you earn CNX instead of letting the quota expire unused.',
    },
  ],
  providers: [
    { id: 'openai', name: 'OpenAI', note: 'GPT models' },
    { id: 'anthropic', name: 'Anthropic', note: 'Claude models' },
    { id: 'google', name: 'Google', note: 'Gemini models' },
    {
      id: 'huggingface',
      name: 'Hugging Face',
      note: 'Open-source models',
    },
  ],
}

export const integrations = [
  {
    name: 'Langchain',
    href: 'https://www.langchain.com',
    gray: '/home/tools/langchain-gray.png',
    color: '/home/tools/langchain.png',
  },
  {
    name: 'ComfyUI',
    href: 'https://www.comfy.org',
    gray: '/home/tools/comfyui-gray.png',
    color: '/home/tools/comfyui.png',
  },
  {
    name: 'CamelAI',
    href: 'https://www.camel-ai.org',
    gray: '/home/tools/camel-ai-gray.png',
    color: '/home/tools/camel-ai.png',
  },
  {
    name: 'Hermes Agent',
    href: 'https://hermes-agent.nousresearch.com',
    gray: '/home/tools/hermes-agent.svg',
    color: '/home/tools/hermes-agent.svg',
  },
]

export const highlights = [
  {
    title: 'Unmatched Scalability',
    items: [
      'Harness the power of a decentralized network with thousands of GPUs at your disposal.',
      'A single API call executes task across thousands of GPUs, eliminating all infrastructure overhead.',
      'Process massive batch tasks with exceptional speed, powered by parallel processing.',
    ],
  },
  {
    title: 'Rock-Solid Reliability',
    items: [
      'Our advanced QoS-based scheduling guarantees optimal task routing and swift response times.',
      'Achieve up to 99.99% task success rate through redundant and concurrent processing.',
    ],
  },
  {
    title: 'Extreme Cost-Effectiveness',
    items: [
      'Benefit from our use of distributed computing resources to enjoy significantly lower costs.',
      'Charges follow actual input and output token usage, so you pay only for what you use.',
    ],
  },
]

export const useCases = [
  {
    title: 'Game & Metaverse World-Building',
    items: [
      'Instantly generate rich lore and dynamic dialogues.',
      'Create endless unique in-game assets and textures.',
      'Build entire universes at an unprecedented scale.',
    ],
  },
  {
    title: 'Asset Production for Film & Animation',
    items: [
      'Bring characters and storyboards to life from text.',
      'Explore infinite stylistic variations for concept art.',
      'Empower creatives with a limitless asset library.',
    ],
  },
  {
    title: 'Large-Scale Data Analysis',
    items: [
      'Uncover hidden insights from massive datasets.',
      'Transform raw data into strategic intelligence.',
      'Analyze sentiment and trends at unparalleled scale.',
    ],
  },
  {
    title: 'Synthetic Data Generation',
    items: [
      'Create millions of diverse text, image, and video samples.',
      'Craft the perfect dataset to overcome data scarcity.',
      'Fuel the next generation of smarter, unbiased AI.',
    ],
  },
  {
    title: 'And Many More...',
    items: [
      'The possibilities are endless.',
      'Unleash your creativity and bring your wildest ideas to life.',
    ],
  },
]
