import { Client, GatewayIntentBits } from 'discord.js'

const USER_ID = '658664592209215493'
const CACHE_MS = 60_000
const LOGIN_TIMEOUT_MS = 12_000

let cache = null
let inflight = null

const text = value => (typeof value === 'string' ? value : value ?? null)
const withTimeout = async (promise, ms, message) => {
    let timer
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms)
    })
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const waitReady = client => new Promise(resolve => {
    let done = false
    const finish = () => { if (!done) { done = true; resolve() } }
    client.once('clientReady', finish)
    client.once('ready', finish)
})

const findMember = async guild => {
    try {
        const result = await guild.members.fetch({ user: USER_ID, withPresences: true, force: true, time: 5_000 })
        const member = result instanceof Map ? result.get(USER_ID) : result
        if (member) return member
    } catch (error) {
        console.warn(`presence fetch failed in ${guild.id}:`, error.message)
    }
    return guild.members.fetch(USER_ID).catch(() => null)
}

const readVoice = (guild, member) => {
    const channel = member?.voice?.channel
    if (!channel) return null
    return {
        guild: guild.name,
        guild_id: guild.id,
        channel: channel.name,
        channel_id: channel.id,
        members: [...channel.members.values()].map(entry => ({
            name: entry.user.username,
            display_name: entry.displayName,
            avatar: entry.displayAvatarURL() || null
        }))
    }
}

const readActivity = activity => ({
    name: text(activity.name),
    type: String(activity.type),
    details: activity.details ?? null,
    state: activity.state ?? null,
    large_image: activity.assets?.largeImageURL() ?? null,
    small_image: activity.assets?.smallImageURL() ?? null,
    buttons: (activity.buttons ?? []).map(button => ({ label: button.label ?? null, url: button.url ?? null })),
    timestamps: {
        start: activity.timestamps?.start ? new Date(activity.timestamps.start).toISOString() : null,
        end: activity.timestamps?.end ? new Date(activity.timestamps.end).toISOString() : null
    }
})

const fetchPresence = async () => {
    const token = process.env.DISCORD_BOT_TOKEN
    if (!token) throw new Error('DISCORD_BOT_TOKEN is not configured')

    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMembers,
            GatewayIntentBits.GuildPresences,
            GatewayIntentBits.GuildVoiceStates
        ]
    })

    try {
        const ready = waitReady(client)
        await withTimeout(client.login(token), LOGIN_TIMEOUT_MS, 'Discord login timed out')
        await withTimeout(ready, LOGIN_TIMEOUT_MS, 'Discord ready timed out')

        let member = null
        let voice = null

        const guilds = [...client.guilds.cache.values()]
        const results = await Promise.all(guilds.map(async guild => ({ guild, found: await findMember(guild) })))
        for (const { guild, found } of results) {
            if (!found) continue
            if (!member || (!member.presence && found.presence)) member = found
            voice ??= readVoice(guild, found)
        }

        return {
            user_id: USER_ID,
            name: member?.user.globalName ?? member?.user.username ?? 'n1gh7shadez',
            avatar: member?.displayAvatarURL() ?? null,
            status: member?.presence?.status ?? 'offline',
            vc_channel: voice,
            activities: (member?.presence?.activities ?? []).map(readActivity),
            timestamp: new Date().toISOString()
        }
    } finally { await client.destroy().catch(() => { }) }
}

const refresh = () => {
    inflight ??= fetchPresence()
        .then(data => {
            cache = { data, at: Date.now() }
            return cache
        })
        .finally(() => {
            inflight = null
        })
    return inflight
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type, If-None-Match')

    if (req.method === 'OPTIONS') return res.status(204).end()
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET, OPTIONS')
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const fresh = cache && Date.now() - cache.at < CACHE_MS

    try {
        const entry = fresh ? cache : await refresh()
        const age = Math.floor((Date.now() - entry.at) / 1000)
        res.setHeader('Cache-Control', `public, max-age=${Math.max(1, CACHE_MS / 1000 - age)}, stale-while-revalidate=60`)
        return res.status(200).json({ ...entry.data, cached: fresh, cache_age: age })
    } catch (error) {
        console.error('presence error:', error)
        if (cache) {
            res.setHeader('Cache-Control', 'no-store')
            return res.status(200).json({ ...cache.data, cached: true, stale: true, cache_age: Math.floor((Date.now() - cache.at) / 1000) })
        }
        return res.status(500).json({ error: 'Failed to fetch Discord user data' })
    }
}
