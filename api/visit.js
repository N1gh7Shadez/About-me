import admin from 'firebase-admin'

const CACHE_MS = 60_000
const COOLDOWN_MS = 15_000
const MAX_TRACKED_IPS = 5_000

const getDb = () => {
    if (!admin.apps.length) {
        const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env
        if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) throw new Error('Firebase credentials are not configured')
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId: FIREBASE_PROJECT_ID,
                clientEmail: FIREBASE_CLIENT_EMAIL,
                privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
            })
        })
    }
    return admin.firestore()
}

const toPayload = data => ({
    count: Number(data?.count) || 0,
    lastVisit: data?.lastVisit?.toDate?.().toISOString() ?? null
})

let cache = { payload: { count: 0, lastVisit: null }, at: 0 }
const cooldowns = new Map()

const clientIp = req => {
    const forwarded = req.headers['x-forwarded-for']
    const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]
    return (first || req.socket?.remoteAddress || '').trim()
}

const pruneCooldowns = now => {
    if (cooldowns.size < MAX_TRACKED_IPS) return
    for (const [ip, at] of cooldowns) if (now - at >= COOLDOWN_MS) cooldowns.delete(ip)
}

export default async function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST')
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const now = Date.now()
    res.setHeader('Cache-Control', req.method === 'GET' ? 'public, max-age=15, s-maxage=15' : 'no-store')

    try {
        const ref = getDb().collection('counters').doc('visitors')

        if (req.method === 'GET') {
            if (now - cache.at >= CACHE_MS) {
                const snapshot = await ref.get()
                cache = { payload: toPayload(snapshot.data()), at: now }
            }
            return res.status(200).json(cache.payload)
        }

        const ip = clientIp(req)
        const last = cooldowns.get(ip)
        if (ip && last && now - last < COOLDOWN_MS) return res.status(200).json(cache.payload)

        pruneCooldowns(now)
        cooldowns.set(ip, now)

        await ref.set({
            count: admin.firestore.FieldValue.increment(1),
            lastVisit: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true })

        const snapshot = await ref.get()
        cache = { payload: toPayload(snapshot.data()), at: now }
        return res.status(200).json(cache.payload)
    } catch (error) {
        console.error('visit error:', error)
        return res.status(500).json({ error: 'Visitor counter unavailable', ...cache.payload })
    }
}
