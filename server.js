// server.js
const express = require('express');
const path = require('path');
const session = require('express-session');
const { MongoClient } = require('mongodb');

// IMPORTANT: node-fetch for weather API
const fetch = (...args) =>
  import('node-fetch').then(({ default: fetch }) => fetch(...args));

const STUDENT_ID = 'm00991801';
const BASE_PATH = `/${STUDENT_ID}`;

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(
  session({
    secret: 'supersecretkey',
    resave: false,
    saveUninitialized: true,
  })
);

const mongoUrl = 'mongodb://localhost:27017';
const dbName = 'recipeshare';
let db;

// -----------------------------------------
// START SERVER + CONNECT TO MONGO
// -----------------------------------------
async function start() {
  const client = new MongoClient(mongoUrl);
  await client.connect();
  db = client.db(dbName);
  console.log('Connected to MongoDB ✔');

  app.get('/', (req, res) =>
    res.sendFile(path.join(__dirname, 'public', 'index.html'))
  );

  // -----------------------------------------
  // REGISTER
  // -----------------------------------------
  app.post(`${BASE_PATH}/register`, async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Missing fields' });

    const exists = await db.collection('users').findOne({ username });
    if (exists) return res.status(400).json({ error: 'Username taken' });

    const result = await db
      .collection('users')
      .insertOne({ username, password, followers: [], following: [] });

    res.json({ ok: true, id: result.insertedId });
  });

  // -----------------------------------------
  // LOGIN
  // -----------------------------------------
  app.post(`${BASE_PATH}/login`, async (req, res) => {
    const { username, password } = req.body;

    const user = await db.collection('users').findOne({ username, password });
    if (!user) return res.status(400).json({ error: 'Bad credentials' });

    req.session.username = username;
    res.json({ ok: true, user: { username } });
  });

  app.get(`${BASE_PATH}/login`, (req, res) => {
    if (req.session.username)
      return res.json({ login: true, username: req.session.username });

    res.json({ login: false });
  });

  app.delete(`${BASE_PATH}/login`, (req, res) => {
    req.session.destroy();
    res.json({ login: false });
  });

  // -----------------------------------------
  // WEATHER API
  // -----------------------------------------
  app.get(`${BASE_PATH}/weather`, async (req, res) => {
    try {
      const lat = req.query.lat || '51.5072';
      const lon = req.query.lon || '-0.1276';

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;

      const response = await fetch(url);
      const json = await response.json();

      if (!json.current_weather) {
        return res.json({ ok: false, error: 'Weather unavailable' });
      }

      res.json({
        ok: true,
        weather: json.current_weather,
      });
    } catch (err) {
      console.error('WEATHER ERROR:', err);
      res.json({ ok: false, error: 'Weather API failed' });
    }
  });

  // -----------------------------------------
  // USER SEARCH
  // -----------------------------------------
  app.get(`${BASE_PATH}/users`, async (req, res) => {
    const q = req.query.q || '';

    const users = await db
      .collection('users')
      .find(
        { username: { $regex: q, $options: 'i' } },
        { projection: { password: 0 } }
      )
      .toArray();

    res.json({ users });
  });

  // -----------------------------------------
  // FOLLOW USER (FULLY FIXED)
  // -----------------------------------------
  app.post(`${BASE_PATH}/follow`, async (req, res) => {
    if (!req.session.username)
      return res.status(401).json({ error: "Not authenticated" });

    const me = req.session.username;
    const target = req.body.target;

    if (!target) return res.json({ error: "No target user" });
    if (me === target) return res.json({ error: "You cannot follow yourself" });

    const myUser = await db.collection("users").findOne({ username: me });
    const targetUser = await db.collection("users").findOne({ username: target });

    if (!targetUser) return res.json({ error: "User not found" });

    // Add to following list
    await db.collection("users").updateOne(
      { username: me },
      { $addToSet: { following: target } }
    );

    // Add to follower list
    await db.collection("users").updateOne(
      { username: target },
      { $addToSet: { followers: me } }
    );

    res.json({ ok: true });
  });

  // -----------------------------------------
  // FEED
  // -----------------------------------------
  app.get(`${BASE_PATH}/feed`, async (req, res) => {
    if (!req.session.username)
      return res.status(401).json({ error: 'Not authenticated' });

    const me = await db
      .collection('users')
      .findOne({ username: req.session.username });

    const posts = await db
      .collection('posts')
      .find({ username: { $in: me.following } })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ posts });
  });

  // -----------------------------------------
  // CREATE POST
  // -----------------------------------------
  app.post(`${BASE_PATH}/posts`, async (req, res) => {
    const { title, ingredients, steps, image } = req.body;

    if (!req.session.username)
      return res.status(401).json({ error: 'Not authenticated' });

    const post = {
      username: req.session.username,
      title,
      ingredients,
      steps,
      image: image || null,
      createdAt: new Date(),
    };

    const result = await db.collection('posts').insertOne(post);
    res.json({ ok: true, id: result.insertedId });
  });

  // -----------------------------------------
  // SEARCH POSTS
  // -----------------------------------------
  app.get(`${BASE_PATH}/posts`, async (req, res) => {
    const q = req.query.q || '';

    const posts = await db
      .collection('posts')
      .find({
        $or: [
          { title: { $regex: q, $options: 'i' } },
          { ingredients: { $regex: q, $options: 'i' } },
          { username: { $regex: q, $options: 'i' } },
        ],
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ posts });
  });

  // -----------------------------------------
  // START SERVER
  // -----------------------------------------
  const port = 8080;
  app.listen(port, () =>
    console.log(`Server running at http://localhost:${port} ✔`)
  );
}

start().catch((err) => console.error(err));
