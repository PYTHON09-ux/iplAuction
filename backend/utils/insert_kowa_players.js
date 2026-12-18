// KOWA Premier League - bulk insert of registered players (64)
// Run in mongosh:  mongosh "<your-connection-string>/<dbName>" insert_kowa_players.js
// (or paste into mongosh after `use <dbName>`)

const auctionEvent = ObjectId('6a31374ba4d7b7480852d8db');

const registrations = [
  { name: "Digvijay Ramchandra Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 38 },
  { name: "Rohit Prakash Chavan", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 38 },
  { name: "Uttam Bandekar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 44 },
  { name: "Vinayak Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 34 },
  { name: "Karan Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 22 },
  { name: "Aniket Kalantre", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 22 },
  { name: "Suhas Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 38 },
  { name: "Vikas Shantaram Kulkarni", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 44 },
  { name: "Mahammad Gulab Makandar", role: 'Bowler', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 46 },
  { name: "Pravin Vijay Shinde", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 32 },
  { name: "Rakesh Ravindra Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 34 },
  { name: "Samadhan Gurav", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 28 },
  { name: "Nandkishor Ramchandra Hodage", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 45 },
  { name: "Fayaj Patel", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 27 },
  { name: "Yasir Najir Mujawar", role: 'All-Rounder', battingStyle: 'Left-Hand', bowlingStyle: 'right-arm-spin', age: 35 },
  { name: "Sk Sarafat", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 20 },
  { name: "Rahul Ravindra Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 31 },
  { name: "Sangram Salokhe", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 40 },
  { name: "Sameer Desai", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 37 },
  { name: "Sujit Narayana Hirave", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 37 },
  { name: "Yusuf Patel", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 25 },
  { name: "Vaibhav Howale", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 34 },
  { name: "Nathuram Dattaram Shigvan", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 35 },
  { name: "Sanket Ravindra Medhe", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 36 },
  { name: "Sunil Subhash Chougale", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 36 },
  { name: "Dhanaji Dilip Gurav", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 34 },
  { name: "Pradip Shinde", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 28 },
  { name: "Ajay Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 33 },
  { name: "Prashant Ananda Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 35 },
  { name: "Ajinkay Prabhakar Nikam", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 31 },
  { name: "Nagesh Kamble", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 36 },
  { name: "Santosh Bevinkatti", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 43 },
  { name: "Machhindra Bhikaji Kumbhar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 43 },
  { name: "Prashant Rajendra Sutar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 31 },
  { name: "Akshay Govind Sutar", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 31 },
  { name: "Tejas Mohan Bhagat", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 27 },
  { name: "Ravindra Bidkar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 47 },
  { name: "Sai Devarde", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 27 },
  { name: "Vinayak Barale", role: 'Bowler', battingStyle: 'Left-Hand', bowlingStyle: 'right-arm-fast', age: 32 },
  { name: "Santosh Jotiba Sutar", role: 'Bowler', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 29 },
  { name: "Sanjay Gurav", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 45 },
  { name: "Ganesh Shamrav Kambale", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 20 },
  { name: "Deepak Pandit", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 34 },
  { name: "Niranjan Nagnur", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 20 },
  { name: "Sagar Salokhe", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 42 },
  { name: "Rakesh Gorwade", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 36 },
  { name: "Shree Shinde", role: 'Bowler', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 25 },
  { name: "Akshay Ghatge", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 30 },
  { name: "Sushant Dilip Rhatwal", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 28 },
  { name: "Akshay Yashawant Sawant", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 28 },
  { name: "Nitin Desai", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 35 },
  { name: "Vrushabh Ravindra Magdum", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 25 },
  { name: "Pranav Gajanan Patil", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 19 },
  { name: "Girish Potdar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 25 },
  { name: "Ritesh Ramchandra Gurav", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 22 },
  { name: "Suraj Shivaji Jadhav", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 21 },
  { name: "Sagar Kapse", role: 'Bowler', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 31 },
  { name: "Rohan Shete", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 35 },
  { name: "Madhukar Vasant Marathe", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 43 },
  { name: "Karan Kharat", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 24 },
  { name: "Akshay Potdar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 28 },
  { name: "Swapnil Ashtekar", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-spin', age: 41 },
  { name: "Parth Rahul Shinde", role: 'All-Rounder', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 22 },
  { name: "Swroop", role: 'Batsman', battingStyle: 'Right-Hand', bowlingStyle: 'right-arm-fast', age: 50 }
];

const now = new Date();

const docs = registrations.map((p) => ({
  name: p.name,
  role: p.role,
  basePrice: NumberInt(0),
  soldPrice: null,
  team: null,
  auctionEvent: auctionEvent,
  status: 'Unsold',
  battingStyle: p.battingStyle,
  bowlingStyle: p.bowlingStyle,
  nationality: 'Indian',
  age: NumberInt(p.age),
  jerseyNumber: NumberInt(0),
  stats: {
    matches: NumberInt(0),
    runs: NumberInt(0),
    wickets: NumberInt(0),
    average: Double(0)
  },
  auctionOrder: NumberInt(0),
  createdAt: now,
  updatedAt: now,
  __v: NumberInt(0)
}));

// Change 'players' if your collection has a different name
const res = db.players.insertMany(docs);
print('Inserted: ' + Object.keys(res.insertedIds).length);