
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const methodOverride = require('method-override');
const bcrypt = require('bcrypt');
const multer = require('multer');
const morgan = require('morgan');
const expressLayouts = require('express-ejs-layouts');

const connectDB = require('./config/db');
const User = require('./models/User');

const app = express();

// ====== DB ======
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/user_management_web';
connectDB(MONGODB_URI);

// ====== Middleware ======
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(morgan('dev'));
app.use(methodOverride('_method'));

// Sessions (simple auth)
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGODB_URI }),
  cookie: { maxAge: 1000 * 60 * 60 * 8 } // 8 hours
}));

// Static
app.use('/public', express.static(path.join(__dirname, 'public')));

// ====== View Engine (EJS + Layouts) ======
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout'); // views/layout.ejs

// Pass user to templates
app.use((req, res, next) => {
  res.locals.authUser = req.session.user || null;
  next();
});

// ====== Multer for file upload ======
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, 'public', 'uploads'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, unique + ext);
  }
});

function fileFilter (req, file, cb) {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new Error('Only images are allowed'), false);
}

const upload = multer({ storage, fileFilter });

// ====== Auth Middleware ======
function ensureAuth(req, res, next) {
  if (req.session.user) return next();
  return res.redirect('/login');
}

// ====== Routes ======
app.get('/', (req, res) => res.redirect('/login'));

// Signup
app.get('/signup', (req, res) => {
  res.render('signup', { title: 'Sign Up' });
});

app.post('/signup', upload.single('profilePicture'), async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).send('All fields are required');
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).send('Email already registered');

    const hashed = await bcrypt.hash(password, 10);
    const profilePicture = req.file ? `/public/uploads/${req.file.filename}` : '';

    const user = await User.create({ name, email, password: hashed, profilePicture });
    // auto-login
    req.session.user = { id: user._id, name: user.name, email: user.email, profilePicture: user.profilePicture };
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Login
app.get('/login', (req, res) => {
  res.render('login', { title: 'Login' });
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).send('Invalid credentials');
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).send('Invalid credentials');
    req.session.user = { id: user._id, name: user.name, email: user.email, profilePicture: user.profilePicture };
    res.redirect('/dashboard');
  } catch (e) {
    console.error(e);
    res.status(500).send('Server error');
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

// Dashboard
app.get('/dashboard', ensureAuth, async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.render('dashboard', { title: 'Dashboard', users });
});

// Edit
app.get('/edit/:id', ensureAuth, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).send('User not found');
  res.render('updatepage', { title: 'Edit User', user });
});

app.post('/edit/:id', ensureAuth, upload.single('profilePicture'), async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const update = { name, email };
    if (password && password.trim() !== '') {
      update.password = await bcrypt.hash(password, 10);
    }
    if (req.file) update.profilePicture = `/public/uploads/${req.file.filename}`;
    await User.findByIdAndUpdate(req.params.id, update, { new: true });
    res.redirect('/dashboard');
  } catch (e) {
    console.error(e);
    res.status(500).send('Server error');
  }
});

// Delete
app.post('/delete/:id', ensureAuth, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.redirect('/dashboard');
  } catch (e) {
    console.error(e);
    res.status(500).send('Server error');
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
