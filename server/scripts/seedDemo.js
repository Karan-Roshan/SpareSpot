// Fills a user's account with sample data, so the dashboard, Analytics, My bookings and Find parking
// have something real to show while we build. Listings go through the same checks as the website's form.
//
//   npm run seed:demo -- --mobile 9876543210            add (or refresh) the demo data
//   npm run seed:demo -- --mobile 9876543210 --remove   remove it again
//
// What it adds:
//   • "My spaces": listings owned by the user (Delhi and Gurugram), live on the map
//   • Demo hosts with spaces in Delhi and Gurugram, which the user has booked as a driver
//     (upcoming, active, past and one cancelled booking: "Spent this month" and My bookings)
//   • Demo drivers who booked the user's spaces (past, active and upcoming: "Earned this month")
//   • A payment record for every booking
//
// Everything is marked isDemo: true, so removing it never touches real listings, users or bookings.
import 'dotenv/config'
import mongoose from 'mongoose'
import { Booking, Payment, Review, Spot, User } from '../src/models/index.js'
import { refreshSpotRating } from '../src/services/reviews.js'
import { checkAvailability, DRIVER_FEE, generateOtp, HOST_COMMISSION_RATE, priceBooking } from '../src/services/bookingRules.js'
import { listingSchema, toSpot } from '../src/services/listingSchema.js'

/**
 * Prices from an hourly rate of ₹150–300. A full day costs ₹500–750 in step with the hourly rate
 * (₹150/hr → ₹500/day, ₹300/hr → ₹750/day, rounded to ₹50), and a month the same as 15 days.
 */
function rates(hour) {
  const day = Math.round((500 + ((hour - 150) * 250) / 150) / 50) * 50
  return { hour, day, month: day * 15 }
}

const WEEKDAYS = (start, end) => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri'].map((d) => [d, { on: true, start, end }]))

/** The user's own spaces ("My spaces"). */
const MY_LISTINGS = [
  {
    pincode: '110027',
    location: { area: 'Rajouri Garden', district: 'West Delhi', state: 'Delhi' },
    pics: ['driveway-1'],
    spaceType: 'driveway',
    count: 1,
    vehicleSize: 'suv',
    covered: false,
    wellLit: true,
    cctv: false,
    evCharger: false,
    bookingType: 'all',
    availability: { schedule: 'always' },
    multiEntry: true,
    prices: rates(150),
    cancellation: 'flexible',
    address: { line1: 'J-12, Ground Floor', street: 'J Block, Rajouri Garden', landmark: 'Near Rajouri Garden metro', spotNumber: 'Front gate' },
    coords: { lat: 28.6469, lng: 77.1201 },
    accessMethod: 'open',
    accessNotes: 'Park in front of the green gate. Please keep the side lane clear.',
    description:
      'Wide private driveway in front of an independent house in J Block. Easy to reverse in, fits an SUV, and the family is usually at home if you need help.',
    nearby: ['Rajouri Garden metro', 'Rajouri Garden main market', 'Pacific Mall Tagore Garden'],
  },
  {
    pincode: '110070',
    location: { area: 'Vasant Kunj', district: 'South West Delhi', state: 'Delhi' },
    pics: ['basement-1'],
    spaceType: 'basement',
    count: 2,
    sameSize: true,
    vehicleSize: 'sedan',
    covered: true,
    wellLit: true,
    cctv: true,
    evCharger: true,
    evShare: true,
    bookingType: 'all',
    availability: { schedule: 'always' },
    multiEntry: true,
    prices: rates(220),
    cancellation: 'moderate',
    address: {
      line1: 'Flat 402, Tower B',
      building: 'Green Park Apartments',
      street: 'Sector C, Vasant Kunj',
      landmark: 'Near DLF Promenade',
      spotNumber: 'B1-112',
    },
    coords: { lat: 28.5245, lng: 77.1552 },
    accessMethod: 'guard',
    accessNotes: 'Enter from Gate 2 and show your SpareSpot booking code to the guard. Bays B1-112 and B1-113 are on the left in basement 1.',
    description:
      'Two covered bays in the basement of a gated society in Vasant Kunj. Well lit with CCTV at the ramp, and a shared EV charger you can use during your booking.',
    nearby: ['DLF Promenade', 'Ambience Mall Vasant Kunj', 'Fortis Hospital Vasant Kunj'],
  },
  {
    pincode: '122009',
    location: { area: 'Sushant Lok', district: 'Gurugram', state: 'Haryana' },
    pics: ['plot-1'],
    spaceType: 'society',
    count: 1,
    vehicleSize: 'hatchback',
    covered: false,
    wellLit: true,
    cctv: true,
    evCharger: false,
    bookingType: 'monthly',
    availability: { schedule: 'always' },
    multiEntry: true,
    prices: { month: rates(200).month },
    cancellation: 'flexible',
    address: {
      line1: 'C-22, 1st Floor',
      building: 'Lake View Residency',
      street: 'Block C, Sushant Lok 1',
      landmark: 'Near Galleria Market',
      spotNumber: 'P-7',
    },
    coords: { lat: 28.4651, lng: 77.0786 },
    accessMethod: 'guard',
    accessNotes: 'Tell the guard you are parking in slot P-7 and show your booking code.',
    description: 'Open slot inside a small gated society in Sushant Lok 1. Ideal for a monthly parker working nearby. Fits a hatchback comfortably.',
    nearby: ['Galleria Market', 'IFFCO Chowk metro', 'MG Road'],
  },
  {
    pincode: '110001',
    location: { area: 'Connaught Place', district: 'New Delhi', state: 'Delhi' },
    pics: ['office-1'],
    spaceType: 'office',
    count: 3,
    sameSize: true,
    vehicleSize: 'sedan',
    covered: true,
    wellLit: true,
    cctv: true,
    evCharger: false,
    bookingType: 'standard',
    availability: {
      schedule: 'custom',
      custom: { ...WEEKDAYS('08:00', '20:00'), sat: { on: true, start: '10:00', end: '16:00' }, sun: { on: false, start: '09:00', end: '19:00' } },
    },
    multiEntry: false,
    prices: rates(300),
    cancellation: 'moderate',
    address: {
      line1: '3rd Floor, Block F',
      building: 'Regal Business Centre',
      street: 'Inner Circle, Connaught Place',
      landmark: 'Near Rajiv Chowk metro Gate 6',
      spotNumber: 'F-12 to F-14',
    },
    coords: { lat: 28.6315, lng: 77.2167 },
    accessMethod: 'rfid',
    accessNotes: 'Collect the RFID card from reception on the ground floor and tap it at the boom barrier. Return it when you leave.',
    description: 'Three covered bays in an office building in Connaught Place, free on weekdays and Saturday mornings. Two minutes from Rajiv Chowk metro.',
    nearby: ['Rajiv Chowk metro', 'Janpath market', 'Palika Bazaar'],
  },
  {
    pincode: '110024',
    location: { area: 'Lajpat Nagar', district: 'South Delhi', state: 'Delhi' },
    pics: ['driveway-2'],
    spaceType: 'driveway',
    count: 1,
    vehicleSize: 'suv',
    covered: false,
    wellLit: true,
    cctv: false,
    evCharger: false,
    bookingType: 'all',
    availability: { schedule: 'always' },
    multiEntry: true,
    prices: rates(200),
    cancellation: 'flexible',
    address: { line1: 'C-41, Ground Floor', street: 'Lajpat Nagar II', landmark: 'Near Lajpat Nagar metro Gate 3', spotNumber: 'Front of C-41' },
    coords: { lat: 28.5677, lng: 77.2433 },
    accessMethod: 'open',
    accessNotes: 'Park in front of C-41, nose in. The white gate on the left belongs to the neighbour, please keep it clear.',
    description:
      'Private driveway in front of a family home in Lajpat Nagar II, two minutes from the metro and Central Market. Fits an SUV and is free all day.',
    nearby: ['Lajpat Nagar metro', 'Lajpat Nagar Central Market', 'Moolchand Hospital'],
  },
  {
    pincode: '110017',
    location: { area: 'Saket', district: 'South Delhi', state: 'Delhi' },
    pics: ['basement-2'],
    spaceType: 'basement',
    count: 2,
    sameSize: true,
    vehicleSize: 'sedan',
    covered: true,
    wellLit: true,
    cctv: true,
    evCharger: true,
    evShare: true,
    bookingType: 'all',
    availability: { schedule: 'always' },
    multiEntry: true,
    prices: rates(250),
    cancellation: 'moderate',
    address: {
      line1: 'Flat 204, Block B',
      building: 'Sheikh Sarai Apartments',
      street: 'Press Enclave Marg, Saket',
      landmark: 'Opposite Select Citywalk',
      spotNumber: 'B-17',
    },
    coords: { lat: 28.5286, lng: 77.2196 },
    accessMethod: 'guard',
    accessNotes: 'Show your booking code at the main gate. Bays B-17 and B-18 are next to the lift in the basement.',
    description: 'Two covered basement bays opposite Select Citywalk mall, with a guard at the gate round the clock and an EV charger you can use.',
    nearby: ['Select Citywalk', 'Saket metro', 'Max Hospital Saket'],
  },
  {
    pincode: '122002',
    location: { area: 'DLF Cyber City', district: 'Gurugram', state: 'Haryana' },
    pics: ['office-2'],
    spaceType: 'office',
    count: 4,
    sameSize: true,
    vehicleSize: 'suv',
    covered: true,
    wellLit: true,
    cctv: true,
    evCharger: true,
    evShare: true,
    bookingType: 'all',
    availability: {
      schedule: 'custom',
      custom: { ...WEEKDAYS('07:00', '22:00'), sat: { on: true, start: '09:00', end: '18:00' }, sun: { on: false, start: '09:00', end: '18:00' } },
    },
    multiEntry: true,
    prices: rates(280),
    cancellation: 'moderate',
    address: {
      line1: 'Tower C, Basement 2',
      building: 'Cyber Greens',
      street: 'DLF Cyber City Phase 2',
      landmark: 'Near Cyber Hub',
      spotNumber: 'C-B2-31 to C-B2-34',
    },
    coords: { lat: 28.4952, lng: 77.0886 },
    accessMethod: 'rfid',
    accessNotes: 'Take the Tower C ramp to B2. Collect the RFID tag from the parking desk and return it when you leave.',
    description: 'Four covered office bays in Cyber City, a short walk from Cyber Hub and the Rapid Metro. Free on weekdays from 7am and on Saturdays.',
    nearby: ['Cyber Hub', 'Rapid Metro Cyber City', 'Ambience Mall'],
  },
  {
    pincode: '122011',
    location: { area: 'Sector 56', district: 'Gurugram', state: 'Haryana' },
    pics: ['driveway-3'],
    spaceType: 'driveway',
    count: 1,
    vehicleSize: 'sedan',
    covered: false,
    wellLit: false,
    cctv: false,
    evCharger: false,
    bookingType: 'all',
    availability: { schedule: 'working' },
    multiEntry: true,
    prices: rates(180),
    cancellation: 'flexible',
    address: { line1: 'House 1187', street: 'Sector 56', landmark: 'Near HUDA Market Sector 56', spotNumber: 'Driveway' },
    coords: { lat: 28.4236, lng: 77.1029 },
    accessMethod: 'open',
    accessNotes: 'Park on the driveway of house 1187. The family car is out on weekdays.',
    description:
      'Driveway of an independent house in Sector 56, free on weekdays while the family car is out. Quiet street close to Golf Course Extension Road.',
    nearby: ['Sector 55-56 Rapid Metro', 'HUDA Market', 'Golf Course Extension Road'],
  },
  {
    pincode: '110016',
    location: { area: 'Hauz Khas', district: 'South Delhi', state: 'Delhi' },
    pics: ['garage-2'],
    spaceType: 'garage',
    count: 1,
    vehicleSize: 'bike',
    covered: true,
    wellLit: true,
    cctv: true,
    evCharger: false,
    bookingType: 'all',
    availability: { schedule: 'working' },
    multiEntry: true,
    prices: rates(150),
    cancellation: 'strict',
    address: {
      line1: 'Shop 3, Ground Floor',
      building: 'Sai Krupa Apartments',
      street: 'Aurobindo Marg, Hauz Khas',
      landmark: 'Near Hauz Khas metro Gate 3',
      spotNumber: 'G-3',
    },
    coords: { lat: 28.5434, lng: 77.2066 },
    accessMethod: 'key',
    accessNotes: 'The host hands over the garage key at the start of your booking.',
    description: 'Lockable garage for a motorcycle or scooter near Hauz Khas, dry in the monsoon. Free on weekdays while the host is at work.',
    nearby: ['Hauz Khas metro', 'Hauz Khas Village', 'IIT Delhi'],
  },
]

const DAILY = (start, end) => ({ schedule: 'custom', custom: Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, { on: true, start, end }])) })

/** One more space by a demo host, with the usual defaults (open all day, one space, open access). */
const space = (s) => ({
  count: 1,
  covered: false,
  wellLit: true,
  cctv: false,
  evCharger: false,
  bookingType: 'all',
  availability: { schedule: 'always' },
  multiEntry: true,
  cancellation: 'flexible',
  accessMethod: 'open',
  ...s,
})

/**
 * More spaces across Delhi and Gurugram, each from its own demo host, so a search anywhere in either city
 * has several options. Every space has its own photos: no photo is used for two spaces.
 */
const NEARBY_HOSTS = [
  // ——— Delhi ———
  {
    phone: '+919000000104',
    fullName: 'Sunita Rawat',
    verified: true,
    listing: space({
      pincode: '110075',
      location: { area: 'Dwarka Sector 10', district: 'South West Delhi', state: 'Delhi' },
      spaceType: 'society',
      vehicleSize: 'sedan',
      cctv: true,
      prices: rates(180),
      accessMethod: 'guard',
      address: { line1: 'Flat 304, Block C', building: 'Shubham Apartments', street: 'Sector 10, Dwarka', landmark: 'Near Dwarka Sector 10 metro', spotNumber: 'C-17' },
      coords: { lat: 28.581, lng: 77.0577 },
      accessNotes: 'Show your booking code at the main gate. Slot C-17 is behind Block C.',
      description: 'Open parking inside a gated society, a five-minute walk from Dwarka Sector 10 metro. Guard on duty round the clock.',
      nearby: ['Dwarka Sector 10 metro', 'City Centre Mall Dwarka'],
      pics: ['dwarka-1'],
    }),
  },
  {
    phone: '+919000000105',
    fullName: 'Manoj Sethi',
    listing: space({
      pincode: '110058',
      location: { area: 'Janakpuri', district: 'West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'hatchback',
      prices: rates(150),
      address: { line1: 'C-2/41, Ground Floor', street: 'C Block, Janakpuri', landmark: 'Near District Centre', spotNumber: 'Front gate' },
      coords: { lat: 28.6219, lng: 77.0878 },
      accessNotes: 'Park in front of the white gate, nose in.',
      description: 'Driveway of an independent house in C Block, close to Janakpuri District Centre. Best for a hatchback or small sedan.',
      nearby: ['Janakpuri District Centre', 'Janakpuri West metro'],
      pics: ['janakpuri-1'],
    }),
  },
  {
    phone: '+919000000106',
    fullName: 'Kavita Bansal',
    verified: true,
    listing: space({
      pincode: '110034',
      location: { area: 'Pitampura', district: 'North West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'sedan',
      prices: rates(160),
      cancellation: 'moderate',
      address: { line1: 'KP-112', street: 'Kohat Enclave, Pitampura', landmark: 'Near Kohat Enclave metro', spotNumber: 'Side lane' },
      coords: { lat: 28.699, lng: 77.1384 },
      accessNotes: 'Use the side lane entrance and park along the boundary wall.',
      description: 'Private driveway on a quiet lane in Kohat Enclave, two minutes from the metro and Netaji Subhash Place.',
      nearby: ['Kohat Enclave metro', 'Netaji Subhash Place'],
      pics: ['pitampura-1'],
    }),
  },
  {
    phone: '+919000000107',
    fullName: 'Deepak Chauhan',
    listing: space({
      pincode: '110085',
      location: { area: 'Rohini Sector 7', district: 'North West Delhi', state: 'Delhi' },
      spaceType: 'society',
      count: 2,
      sameSize: true,
      vehicleSize: 'suv',
      prices: rates(150),
      accessMethod: 'guard',
      address: { line1: 'Flat 12, Pocket B', building: 'Jaipur Golden Apartments', street: 'Sector 7, Rohini', landmark: 'Near Rohini East metro', spotNumber: 'B-5, B-6' },
      coords: { lat: 28.7158, lng: 77.115 },
      accessNotes: 'Give your booking code to the guard at Gate 1.',
      description: 'Two open bays in a large housing society in Rohini Sector 7. Wide driveway, easy for SUVs.',
      nearby: ['Rohini East metro', 'Unity One Mall Rohini'],
      pics: ['rohini-1'],
    }),
  },
  {
    phone: '+919000000108',
    fullName: 'Ritu Agarwal',
    verified: true,
    listing: space({
      pincode: '110091',
      location: { area: 'Mayur Vihar Phase 1', district: 'East Delhi', state: 'Delhi' },
      spaceType: 'society',
      vehicleSize: 'sedan',
      cctv: true,
      prices: rates(170),
      accessMethod: 'guard',
      address: { line1: 'Flat 210', building: 'Samachar Apartments', street: 'Mayur Vihar Phase 1', landmark: 'Near Mayur Vihar Phase 1 metro', spotNumber: 'P-22' },
      coords: { lat: 28.6046, lng: 77.2943 },
      accessNotes: 'Show your code to the guard; slot P-22 is next to the community hall.',
      description: 'Society parking with CCTV, a short walk from Mayur Vihar Phase 1 metro. Handy for Noida and ITO commuters.',
      nearby: ['Mayur Vihar Phase 1 metro', 'Akshardham'],
      pics: ['mayur-vihar-1'],
    }),
  },
  {
    phone: '+919000000109',
    fullName: 'Harish Goel',
    listing: space({
      pincode: '110092',
      location: { area: 'Preet Vihar', district: 'East Delhi', state: 'Delhi' },
      spaceType: 'shop',
      vehicleSize: 'hatchback',
      availability: DAILY('08:00', '22:00'),
      prices: rates(160),
      address: { line1: 'Shop 14', street: 'Vikas Marg, Preet Vihar', landmark: 'Near Preet Vihar metro', spotNumber: 'In front of shop 14' },
      coords: { lat: 28.6418, lng: 77.295 },
      accessNotes: 'Park in front of the shutter of shop 14. Open 8 AM to 10 PM.',
      description: 'Space in front of a shop on Vikas Marg, right by Preet Vihar metro. Open every day from 8 AM to 10 PM.',
      nearby: ['Preet Vihar metro', 'V3S Mall'],
      pics: ['preet-vihar-1'],
    }),
  },
  {
    phone: '+919000000110',
    fullName: 'Anil Kapoor',
    verified: true,
    listing: space({
      pincode: '110019',
      location: { area: 'Nehru Place', district: 'South Delhi', state: 'Delhi' },
      spaceType: 'office',
      count: 3,
      sameSize: true,
      vehicleSize: 'sedan',
      covered: true,
      cctv: true,
      availability: { schedule: 'working' },
      prices: rates(240),
      cancellation: 'moderate',
      accessMethod: 'rfid',
      address: { line1: '5th Floor, Eros Corporate Tower', street: 'Nehru Place', landmark: 'Near Nehru Place metro', spotNumber: 'Level 2, bays 31–33' },
      coords: { lat: 28.5494, lng: 77.2515 },
      accessNotes: 'Collect the RFID card from reception with your booking code. Weekdays 9 AM to 7 PM.',
      description: 'Covered office parking in a Nehru Place tower, free on weekdays during working hours. Lift straight to the market.',
      nearby: ['Nehru Place metro', 'Nehru Place market'],
      pics: ['nehru-place-1'],
    }),
  },
  {
    phone: '+919000000111',
    fullName: 'Meera Joshi',
    verified: true,
    listing: space({
      pincode: '110024',
      location: { area: 'Defence Colony', district: 'South Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'suv',
      cctv: true,
      prices: rates(280),
      cancellation: 'moderate',
      address: { line1: 'D-219', street: 'D Block, Defence Colony', landmark: 'Near Defence Colony Market', spotNumber: 'Driveway' },
      coords: { lat: 28.5733, lng: 77.231 },
      accessNotes: 'The gate is left open for bookings. Park on the right side of the driveway.',
      description: 'Paved driveway of a family home in D Block with CCTV at the gate. Fits a full-size SUV.',
      nearby: ['Defence Colony Market', 'Lajpat Nagar metro'],
      pics: ['defence-colony-1'],
    }),
  },
  {
    phone: '+919000000112',
    fullName: 'Sanjay Arora',
    listing: space({
      pincode: '110016',
      location: { area: 'Green Park', district: 'South Delhi', state: 'Delhi' },
      spaceType: 'garage',
      vehicleSize: 'sedan',
      covered: true,
      prices: rates(260),
      cancellation: 'strict',
      accessMethod: 'key',
      address: { line1: 'S-36', street: 'Green Park Main', landmark: 'Near Green Park metro', spotNumber: 'Garage' },
      coords: { lat: 28.5585, lng: 77.2069 },
      accessNotes: 'Collect the garage key from the caretaker at the side door.',
      description: 'Private lockable garage in Green Park Main, a short walk from Green Park metro and Aurobindo Market.',
      nearby: ['Green Park metro', 'Aurobindo Market'],
      pics: ['green-park-1'],
    }),
  },
  {
    phone: '+919000000113',
    fullName: 'Imran Qureshi',
    listing: space({
      pincode: '110017',
      location: { area: 'Malviya Nagar', district: 'South Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'bike',
      prices: rates(60),
      address: { line1: 'B-77', street: 'Shivalik Road, Malviya Nagar', landmark: 'Near Malviya Nagar metro', spotNumber: 'Inside the gate' },
      coords: { lat: 28.533, lng: 77.211 },
      accessNotes: 'Two-wheelers only. Park inside the gate, on the left.',
      description: 'Safe two-wheeler parking inside the gate of a house on Shivalik Road, five minutes from Malviya Nagar metro.',
      nearby: ['Malviya Nagar metro', 'Saket Select Citywalk'],
      pics: ['malviya-nagar-1', 'malviya-nagar-2'],
    }),
  },
  {
    phone: '+919000000114',
    fullName: 'Pooja Saxena',
    verified: true,
    listing: space({
      pincode: '110019',
      location: { area: 'Kalkaji', district: 'South Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'hatchback',
      prices: rates(170),
      address: { line1: 'H-14', street: 'H Block, Kalkaji', landmark: 'Near Kalkaji Mandir metro', spotNumber: 'Front gate' },
      coords: { lat: 28.539, lng: 77.259 },
      accessNotes: 'Park in front of the gate, close to the wall.',
      description: 'Open driveway next to a small lawn in H Block, Kalkaji. Close to Kalkaji Mandir metro and Nehru Place.',
      nearby: ['Kalkaji Mandir metro', 'Nehru Place'],
      pics: ['kalkaji-1'],
    }),
  },
  {
    phone: '+919000000115',
    fullName: 'Gaurav Jain',
    listing: space({
      pincode: '110006',
      location: { area: 'Chandni Chowk', district: 'Central Delhi', state: 'Delhi' },
      spaceType: 'shop',
      count: 4,
      sameSize: true,
      vehicleSize: 'bike',
      availability: DAILY('09:00', '21:00'),
      prices: rates(60),
      accessMethod: 'guard',
      address: { line1: '1102, Katra Neel', street: 'Chandni Chowk', landmark: 'Near Chandni Chowk metro', spotNumber: 'Courtyard' },
      coords: { lat: 28.6506, lng: 77.2303 },
      accessNotes: 'Two-wheelers only. The attendant will show you a spot in the courtyard.',
      description: 'Two-wheeler parking in a shop courtyard off Chandni Chowk, with an attendant from 9 AM to 9 PM. Avoid the market rush.',
      nearby: ['Chandni Chowk metro', 'Red Fort'],
      pics: ['chandni-chowk-1', 'chandni-chowk-2'],
    }),
  },
  {
    phone: '+919000000116',
    fullName: 'Vinod Yadav',
    listing: space({
      pincode: '110055',
      location: { area: 'Paharganj', district: 'Central Delhi', state: 'Delhi' },
      spaceType: 'plot',
      count: 6,
      sameSize: true,
      vehicleSize: 'sedan',
      prices: rates(150),
      accessMethod: 'guard',
      address: { line1: 'Plot 8', street: 'Chuna Mandi, Paharganj', landmark: 'Near New Delhi Railway Station', spotNumber: 'Any free bay' },
      coords: { lat: 28.644, lng: 77.213 },
      accessNotes: 'Show your code to the attendant at the gate.',
      description: 'Open parking plot in Paharganj, a short walk from New Delhi Railway Station. Good for drop-offs and long stays.',
      nearby: ['New Delhi Railway Station', 'RK Ashram Marg metro'],
      pics: ['paharganj-1', 'paharganj-2'],
    }),
  },
  {
    phone: '+919000000117',
    fullName: 'Rakesh Mehta',
    verified: true,
    listing: space({
      pincode: '110020',
      location: { area: 'Okhla Phase 2', district: 'South East Delhi', state: 'Delhi' },
      spaceType: 'plot',
      count: 5,
      sameSize: true,
      vehicleSize: 'van',
      availability: { schedule: 'working' },
      prices: rates(150),
      accessMethod: 'guard',
      address: { line1: 'Plot C-41', street: 'Okhla Industrial Area Phase 2', landmark: 'Near Okhla NSIC metro', spotNumber: 'Yard' },
      coords: { lat: 28.5355, lng: 77.2737 },
      accessNotes: 'Weekdays 9 AM to 7 PM. Report to the security cabin first.',
      description: 'Large open yard in Okhla Phase 2 with room for vans and tempos. Open on weekdays during working hours.',
      nearby: ['Okhla NSIC metro', 'Govindpuri'],
      pics: ['okhla-1'],
    }),
  },
  {
    phone: '+919000000118',
    fullName: 'Shalini Verma',
    listing: space({
      pincode: '110092',
      location: { area: 'Laxmi Nagar', district: 'East Delhi', state: 'Delhi' },
      spaceType: 'society',
      count: 3,
      sameSize: true,
      vehicleSize: 'bike',
      prices: rates(60),
      address: { line1: 'Flat 4, Building 17', street: 'Vijay Block, Laxmi Nagar', landmark: 'Near Laxmi Nagar metro', spotNumber: 'Stilt parking' },
      coords: { lat: 28.6304, lng: 77.2773 },
      accessNotes: 'Two-wheelers only. Park in the stilt area under Building 17.',
      description: 'Two-wheeler spots in the stilt parking of a residential building, three minutes from Laxmi Nagar metro.',
      nearby: ['Laxmi Nagar metro', 'Nirman Vihar'],
      pics: ['laxmi-nagar-1', 'laxmi-nagar-2'],
    }),
  },
  {
    phone: '+919000000119',
    fullName: 'Ajay Khurana',
    verified: true,
    listing: space({
      pincode: '110026',
      location: { area: 'Punjabi Bagh', district: 'West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'suv',
      prices: rates(220),
      cancellation: 'moderate',
      address: { line1: '22/41', street: 'West Punjabi Bagh', landmark: 'Near Punjabi Bagh West metro', spotNumber: 'Driveway' },
      coords: { lat: 28.6683, lng: 77.1316 },
      accessNotes: 'Drive straight in; the gate is open during bookings.',
      description: 'Wide driveway of a bungalow in West Punjabi Bagh with space for a large SUV. Quiet, tree-lined road.',
      nearby: ['Punjabi Bagh West metro', 'Pacific Mall Punjabi Bagh'],
      pics: ['punjabi-bagh-1'],
    }),
  },
  {
    phone: '+919000000120',
    fullName: 'Nidhi Malhotra',
    verified: true,
    listing: space({
      pincode: '110037',
      location: { area: 'Aerocity', district: 'South West Delhi', state: 'Delhi' },
      spaceType: 'office',
      count: 4,
      sameSize: true,
      vehicleSize: 'sedan',
      covered: true,
      cctv: true,
      evCharger: true,
      evShare: true,
      prices: rates(300),
      cancellation: 'moderate',
      accessMethod: 'rfid',
      address: { line1: 'Worldmark 2, Ground Floor', street: 'Asset 8, Aerocity', landmark: 'Near Aerocity metro', spotNumber: 'B2, bays 104–107' },
      coords: { lat: 28.5503, lng: 77.121 },
      accessNotes: 'Collect the access card from the parking desk with your booking code.',
      description: 'Covered basement parking in an Aerocity office complex with EV charging. Ten minutes from the airport terminals.',
      nearby: ['Aerocity metro', 'IGI Airport T3'],
      pics: ['aerocity-1'],
    }),
  },
  {
    phone: '+919000000121',
    fullName: 'Suresh Bhalla',
    listing: space({
      pincode: '110009',
      location: { area: 'Model Town', district: 'North West Delhi', state: 'Delhi' },
      spaceType: 'garage',
      vehicleSize: 'sedan',
      covered: true,
      prices: rates(200),
      accessMethod: 'key',
      address: { line1: 'F-9', street: 'Model Town 2', landmark: 'Near Model Town metro', spotNumber: 'Carport' },
      coords: { lat: 28.7166, lng: 77.1905 },
      accessNotes: 'Ring the bell; the family will open the carport gate.',
      description: 'Covered carport behind a high boundary wall in Model Town 2. Shaded and secure for long stays.',
      nearby: ['Model Town metro', 'Model Town Lake'],
      pics: ['model-town-1'],
    }),
  },

  // ——— Gurugram ———
  {
    phone: '+919000000122',
    fullName: 'Rajiv Dahiya',
    listing: space({
      pincode: '122001',
      location: { area: 'Sector 29', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'plot',
      count: 8,
      sameSize: true,
      vehicleSize: 'sedan',
      prices: rates(200),
      accessMethod: 'guard',
      address: { line1: 'Plot 31', street: 'Sector 29', landmark: 'Near Leisure Valley Park', spotNumber: 'Any free bay' },
      coords: { lat: 28.4682, lng: 77.064 },
      accessNotes: 'Show your code to the attendant; park in any free bay.',
      description: 'Open parking lot behind the Sector 29 restaurants and pubs. Great for evenings out near Leisure Valley.',
      nearby: ['Leisure Valley Park', 'IFFCO Chowk metro'],
      pics: ['sector-29-1'],
    }),
  },
  {
    phone: '+919000000123',
    fullName: 'Ananya Rao',
    verified: true,
    listing: space({
      pincode: '122011',
      location: { area: 'Golf Course Road', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'society',
      vehicleSize: 'suv',
      covered: true,
      cctv: true,
      evCharger: true,
      evShare: true,
      prices: rates(300),
      cancellation: 'moderate',
      accessMethod: 'guard',
      address: { line1: 'Tower 3, Flat 1804', building: 'DLF The Crest', street: 'Sector 54, Golf Course Road', landmark: 'Near Sector 54 Chowk Rapid Metro', spotNumber: 'B1-221' },
      coords: { lat: 28.44, lng: 77.1003 },
      accessNotes: 'Register at the visitor desk with your booking code, then take ramp B.',
      description: 'Covered basement bay with an EV charger in a premium Golf Course Road society. Fits large SUVs.',
      nearby: ['Sector 54 Chowk Rapid Metro', 'Golf Course Road'],
      pics: ['golf-course-road-1'],
    }),
  },
  {
    phone: '+919000000124',
    fullName: 'Karan Sood',
    listing: space({
      pincode: '122002',
      location: { area: 'MG Road', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'office',
      count: 5,
      sameSize: true,
      vehicleSize: 'sedan',
      cctv: true,
      prices: rates(250),
      accessMethod: 'guard',
      address: { line1: 'Tower B, MGF Metropolis', street: 'MG Road', landmark: 'Near MG Road metro', spotNumber: 'Surface lot, row D' },
      coords: { lat: 28.4795, lng: 77.08 },
      accessNotes: 'Tell the guard you have a SpareSpot booking; row D is reserved.',
      description: 'Surface parking at an office building on MG Road, a two-minute walk from MG Road metro and the malls.',
      nearby: ['MG Road metro', 'MGF Metropolis Mall'],
      pics: ['mg-road-1', 'mg-road-2'],
    }),
  },
  {
    phone: '+919000000125',
    fullName: 'Tanvi Grover',
    listing: space({
      pincode: '122002',
      location: { area: 'DLF Phase 3', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      count: 2,
      sameSize: true,
      vehicleSize: 'bike',
      covered: true,
      prices: rates(60),
      address: { line1: 'U-21/14', street: 'U Block, DLF Phase 3', landmark: 'Near Cyber Hub', spotNumber: 'Porch' },
      coords: { lat: 28.493, lng: 77.095 },
      accessNotes: 'Two-wheelers only. Park under the porch.',
      description: 'Covered two-wheeler parking under the porch of a house in U Block, walking distance from Cyber Hub.',
      nearby: ['Cyber Hub', 'Moulsari Avenue Rapid Metro'],
      pics: ['dlf-phase-3-1', 'garage-1'],
    }),
  },
  {
    phone: '+919000000126',
    fullName: 'Vivek Tomar',
    verified: true,
    listing: space({
      pincode: '122015',
      location: { area: 'Udyog Vihar Phase 4', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'office',
      count: 3,
      sameSize: true,
      vehicleSize: 'sedan',
      cctv: true,
      availability: { schedule: 'working' },
      prices: rates(200),
      accessMethod: 'guard',
      address: { line1: 'Plot 212', street: 'Udyog Vihar Phase 4', landmark: 'Near Udyog Vihar bus stop', spotNumber: 'Visitor parking' },
      coords: { lat: 28.504, lng: 77.079 },
      accessNotes: 'Weekdays 9 AM to 7 PM. Show your code at the gate.',
      description: 'Office visitor parking in Udyog Vihar Phase 4, free for bookings on weekdays during working hours.',
      nearby: ['Udyog Vihar', 'Ambience Mall'],
      pics: ['udyog-vihar-1'],
    }),
  },
  {
    phone: '+919000000127',
    fullName: 'Mohit Kataria',
    listing: space({
      pincode: '122001',
      location: { area: 'Sector 14', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      vehicleSize: 'sedan',
      prices: rates(170),
      address: { line1: 'House 412', street: 'Sector 14', landmark: 'Near Sector 14 market', spotNumber: 'Front gate' },
      coords: { lat: 28.473, lng: 77.045 },
      accessNotes: 'Park in front of the gate, leave the lane clear.',
      description: 'Driveway in front of a house in Sector 14, close to the market and the old Delhi–Gurgaon road.',
      nearby: ['Sector 14 market', 'Old Gurgaon'],
      pics: ['sector-14-1'],
    }),
  },
  {
    phone: '+919000000128',
    fullName: 'Isha Kohli',
    verified: true,
    listing: space({
      pincode: '122001',
      location: { area: 'South City 1', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      vehicleSize: 'hatchback',
      prices: rates(180),
      address: { line1: 'C-1102', street: 'Block C, South City 1', landmark: 'Near Signature Towers', spotNumber: 'Gate' },
      coords: { lat: 28.456, lng: 77.064 },
      accessNotes: 'Park by the gate; the pink house on the left.',
      description: 'Quiet, tree-lined residential street in South City 1. Driveway space close to Signature Towers chowk.',
      nearby: ['Signature Towers', 'Medanta Hospital'],
      pics: ['south-city-1'],
    }),
  },
  {
    phone: '+919000000129',
    fullName: 'Naveen Hooda',
    listing: space({
      pincode: '122017',
      location: { area: 'Palam Vihar', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      vehicleSize: 'suv',
      prices: rates(160),
      address: { line1: 'G-1/7', street: 'Block G, Palam Vihar', landmark: 'Near Palam Vihar market', spotNumber: 'Marked bay' },
      coords: { lat: 28.507, lng: 77.042 },
      accessNotes: 'Use the marked bay in front of the house.',
      description: 'Marked bay outside a house in Palam Vihar, close to the market and Dwarka Expressway.',
      nearby: ['Palam Vihar market', 'Dwarka Expressway'],
      pics: ['palam-vihar-1'],
    }),
  },
  {
    phone: '+919000000130',
    fullName: 'Aditi Chawla',
    verified: true,
    listing: space({
      pincode: '122003',
      location: { area: 'Sector 57', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'society',
      count: 2,
      sameSize: true,
      vehicleSize: 'sedan',
      cctv: true,
      prices: rates(200),
      accessMethod: 'guard',
      address: { line1: 'Flat 6B', building: 'Sushant Estate', street: 'Sector 57', landmark: 'Near Sector 56 Rapid Metro', spotNumber: 'Visitor bays V3, V4' },
      coords: { lat: 28.423, lng: 77.082 },
      accessNotes: 'Give your booking code at the gate; visitor bays are by the clubhouse.',
      description: 'Visitor bays in a gated society in Sector 57, near Golf Course Extension Road. CCTV and guard at the gate.',
      nearby: ['Sector 56 Rapid Metro', 'Golf Course Extension Road'],
      pics: ['sector-57-1'],
    }),
  },
  {
    phone: '+919000000131',
    fullName: 'Rohan Bedi',
    listing: space({
      pincode: '122018',
      location: { area: 'Nirvana Country', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'garage',
      vehicleSize: 'suv',
      covered: true,
      prices: rates(240),
      cancellation: 'strict',
      accessMethod: 'key',
      address: { line1: 'W-12/7', street: 'Nirvana Country, Sector 50', landmark: 'Near South City 2', spotNumber: 'Garage' },
      coords: { lat: 28.418, lng: 77.062 },
      accessNotes: 'Collect the garage key from the guard at the block entrance.',
      description: 'Private covered garage in a villa in Nirvana Country. Fits a large SUV, with a shutter that locks.',
      nearby: ['South City 2', 'Sohna Road'],
      pics: ['nirvana-country-1'],
    }),
  },
  {
    phone: '+919000000132',
    fullName: 'Prakash Yadav',
    listing: space({
      pincode: '122004',
      location: { area: 'Sector 82', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'society',
      count: 4,
      sameSize: true,
      vehicleSize: 'sedan',
      prices: rates(150),
      accessMethod: 'guard',
      address: { line1: 'Tower 9, Flat 703', building: 'Vatika India Next', street: 'Sector 82', landmark: 'Near NH-48', spotNumber: 'Surface bays S1–S4' },
      coords: { lat: 28.386, lng: 76.962 },
      accessNotes: 'Show your code at the gate; surface bays are near Tower 9.',
      description: 'Surface parking in a new township in Sector 82, off NH-48. Plenty of space and easy access to the highway.',
      nearby: ['NH-48', 'Manesar'],
      pics: ['sector-82-1'],
    }),
  },
  {
    phone: '+919000000133',
    fullName: 'Simran Gill',
    verified: true,
    listing: space({
      pincode: '122009',
      location: { area: 'Galleria Market', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'shop',
      count: 4,
      sameSize: true,
      vehicleSize: 'bike',
      availability: DAILY('10:00', '23:00'),
      prices: rates(60),
      address: { line1: 'Shop 27', street: 'Galleria Market, DLF Phase 4', landmark: 'Near Galleria Market', spotNumber: 'Beside shop 27' },
      coords: { lat: 28.4675, lng: 77.082 },
      accessNotes: 'Two-wheelers only. Park beside shop 27, 10 AM to 11 PM.',
      description: 'Two-wheeler parking beside a shop in Galleria Market, open 10 AM to 11 PM every day. Skip the hunt for a spot.',
      nearby: ['Galleria Market', 'Arcadia Market'],
      pics: ['galleria-1'],
    }),
  },
  // ——— More choice around Dwarka, Rohini, West Delhi and New Gurugram ———
  {
    phone: '+919000000134',
    fullName: 'Lalit Sharma',
    verified: true,
    listing: space({
      pincode: '110075',
      location: { area: 'Dwarka Sector 6', district: 'South West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'hatchback',
      prices: rates(160),
      address: { line1: 'Plot 23, Ground Floor', street: 'Sector 6, Dwarka', landmark: 'Near Dwarka Sector 9 metro', spotNumber: 'Front gate' },
      coords: { lat: 28.59, lng: 77.07 },
      accessNotes: 'Park in front of the gate, close to the boundary wall.',
      description: 'Driveway of a builder floor on a quiet lane in Dwarka Sector 6, a short walk from the market.',
      nearby: ['Dwarka Sector 9 metro', 'Sector 6 market'],
      pics: ['dwarka-6-1'],
    }),
  },
  {
    phone: '+919000000135',
    fullName: 'Harpreet Kaur',
    listing: space({
      pincode: '110077',
      location: { area: 'Dwarka Sector 21', district: 'South West Delhi', state: 'Delhi' },
      spaceType: 'plot',
      count: 6,
      sameSize: true,
      vehicleSize: 'sedan',
      prices: rates(170),
      accessMethod: 'guard',
      address: { line1: 'Plot 4', street: 'Sector 21, Dwarka', landmark: 'Near Dwarka Sector 21 metro', spotNumber: 'Any free bay' },
      coords: { lat: 28.5523, lng: 77.0583 },
      accessNotes: 'Show your code to the attendant at the entrance.',
      description: 'Open parking plot near Dwarka Sector 21 metro, handy for the Airport Express line and long stays.',
      nearby: ['Dwarka Sector 21 metro', 'Airport Express Line'],
      pics: ['dwarka-21-1'],
    }),
  },
  {
    phone: '+919000000136',
    fullName: 'Sandeep Rana',
    listing: space({
      pincode: '110059',
      location: { area: 'Uttam Nagar', district: 'West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      count: 2,
      sameSize: true,
      vehicleSize: 'bike',
      prices: rates(60),
      address: { line1: 'WZ-118', street: 'Om Vihar, Uttam Nagar', landmark: 'Near Uttam Nagar East metro', spotNumber: 'Inside the gate' },
      coords: { lat: 28.621, lng: 77.056 },
      accessNotes: 'Two-wheelers only. Park inside the gate on the right.',
      description: 'Two-wheeler parking inside the gate of a house in Om Vihar, a few minutes from Uttam Nagar East metro.',
      nearby: ['Uttam Nagar East metro', 'Najafgarh Road'],
      pics: ['uttam-nagar-1'],
    }),
  },
  {
    phone: '+919000000137',
    fullName: 'Geeta Bhatt',
    verified: true,
    listing: space({
      pincode: '110085',
      location: { area: 'Rohini Sector 3', district: 'North West Delhi', state: 'Delhi' },
      spaceType: 'society',
      vehicleSize: 'sedan',
      cctv: true,
      prices: rates(160),
      accessMethod: 'guard',
      address: { line1: 'Flat 502', street: 'Sector 3, Rohini', landmark: 'Near Rithala metro', spotNumber: 'Visitor bay V2' },
      coords: { lat: 28.699, lng: 77.101 },
      accessNotes: 'Register at the gate with your booking code.',
      description: 'Visitor bay in a gated residential tower in Rohini Sector 3, with CCTV and a guard at the gate.',
      nearby: ['Rithala metro', 'Japanese Park'],
      pics: ['rohini-3-1'],
    }),
  },
  {
    phone: '+919000000138',
    fullName: 'Ashok Nanda',
    listing: space({
      pincode: '110088',
      location: { area: 'Shalimar Bagh', district: 'North West Delhi', state: 'Delhi' },
      spaceType: 'driveway',
      vehicleSize: 'sedan',
      prices: rates(180),
      address: { line1: 'BG-4/22', street: 'BG Block, Shalimar Bagh', landmark: 'Near Shalimar Bagh metro', spotNumber: 'Driveway' },
      coords: { lat: 28.718, lng: 77.164 },
      accessNotes: 'The gate is open during bookings; park behind the tree.',
      description: 'Shaded driveway of a family home in BG Block, Shalimar Bagh, near the metro and Fortis Hospital.',
      nearby: ['Shalimar Bagh metro', 'Fortis Hospital Shalimar Bagh'],
      pics: ['shalimar-bagh-1'],
    }),
  },
  {
    phone: '+919000000139',
    fullName: 'Mukesh Arora',
    verified: true,
    listing: space({
      pincode: '110015',
      location: { area: 'Kirti Nagar', district: 'West Delhi', state: 'Delhi' },
      spaceType: 'shop',
      vehicleSize: 'hatchback',
      availability: DAILY('10:00', '21:00'),
      prices: rates(170),
      address: { line1: 'Shop 6', street: 'Furniture Market, Kirti Nagar', landmark: 'Near Kirti Nagar metro', spotNumber: 'In front of shop 6' },
      coords: { lat: 28.655, lng: 77.145 },
      accessNotes: 'Park in front of shop 6, 10 AM to 9 PM.',
      description: 'Space in front of a shop in the Kirti Nagar furniture market, open every day from 10 AM to 9 PM.',
      nearby: ['Kirti Nagar metro', 'Kirti Nagar furniture market'],
      pics: ['kirti-nagar-1'],
    }),
  },
  {
    phone: '+919000000140',
    fullName: 'Neeraj Kalra',
    listing: space({
      pincode: '110008',
      location: { area: 'Rajendra Place', district: 'Central Delhi', state: 'Delhi' },
      spaceType: 'office',
      count: 3,
      sameSize: true,
      vehicleSize: 'sedan',
      covered: true,
      cctv: true,
      availability: { schedule: 'working' },
      prices: rates(230),
      accessMethod: 'rfid',
      cancellation: 'moderate',
      address: { line1: 'Hemkunt Chambers, Basement', street: 'Rajendra Place', landmark: 'Near Rajendra Place metro', spotNumber: 'B1, bays 12–14' },
      coords: { lat: 28.6425, lng: 77.178 },
      accessNotes: 'Collect the access card at the parking desk. Weekdays 9 AM to 7 PM.',
      description: 'Covered office parking in Rajendra Place, right by the metro. Free for bookings on weekdays during working hours.',
      nearby: ['Rajendra Place metro', 'Patel Nagar'],
      pics: ['rajendra-place-1'],
    }),
  },
  {
    phone: '+919000000141',
    fullName: 'Jyoti Sangwan',
    verified: true,
    listing: space({
      pincode: '122004',
      location: { area: 'Sector 83', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'society',
      count: 3,
      sameSize: true,
      vehicleSize: 'suv',
      cctv: true,
      prices: rates(160),
      accessMethod: 'guard',
      address: { line1: 'Tower 2, Flat 1201', street: 'Sector 83', landmark: 'Near Dwarka Expressway', spotNumber: 'Surface bays S7–S9' },
      coords: { lat: 28.393, lng: 76.975 },
      accessNotes: 'Show your code at the gate; surface bays are by Tower 2.',
      description: 'Surface parking in a new gated society in Sector 83, close to Dwarka Expressway and NH-48.',
      nearby: ['Dwarka Expressway', 'NH-48'],
      pics: ['sector-83-1'],
    }),
  },
  {
    phone: '+919000000142',
    fullName: 'Pankaj Malik',
    listing: space({
      pincode: '122004',
      location: { area: 'Sector 84', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      vehicleSize: 'sedan',
      prices: rates(150),
      address: { line1: 'Villa 18', street: 'Sector 84', landmark: 'Near Sector 84 market', spotNumber: 'Driveway' },
      coords: { lat: 28.392, lng: 76.956 },
      accessNotes: 'Park in the driveway, in front of the garage door.',
      description: 'Driveway of an independent villa on a tree-lined street in Sector 84. Quiet and easy to reach from NH-48.',
      nearby: ['Sector 84 market', 'NH-48'],
      pics: ['sector-84-1'],
    }),
  },
  {
    phone: '+919000000143',
    fullName: 'Divya Rathi',
    verified: true,
    listing: space({
      pincode: '122018',
      location: { area: 'Sector 48', district: 'Gurugram', state: 'Haryana' },
      spaceType: 'driveway',
      vehicleSize: 'hatchback',
      prices: rates(190),
      address: { line1: 'House 1187', street: 'Sector 48, Sohna Road', landmark: 'Near Omaxe Celebration Mall', spotNumber: 'Front gate' },
      coords: { lat: 28.416, lng: 77.039 },
      accessNotes: 'Park in front of the gate; ring the bell if the lane is busy.',
      description: 'Driveway on a residential street in Sector 48, a short drive from Omaxe Celebration Mall and Sohna Road offices.',
      nearby: ['Omaxe Celebration Mall', 'Sohna Road'],
      pics: ['sector-48-1'],
    }),
  },
]

/** Other people's spaces: the first three are ones the user has booked as a driver, the rest fill the map. */
const DEMO_HOSTS = [
  {
    phone: '+919000000101',
    fullName: 'Rohit Malhotra',
    verified: true,
    listing: {
      pincode: '110005',
      location: { area: 'Karol Bagh', district: 'Central Delhi', state: 'Delhi' },
      pics: ['shop-1'],
      spaceType: 'society',
      count: 2,
      sameSize: true,
      vehicleSize: 'sedan',
      covered: false,
      wellLit: true,
      cctv: false,
      evCharger: false,
      bookingType: 'all',
      availability: { schedule: 'always' },
      multiEntry: true,
      prices: rates(200),
      cancellation: 'flexible',
      address: {
        line1: '16/7, Block 16',
        building: 'WEA Residents Society',
        street: 'Ajmal Khan Road, Karol Bagh',
        landmark: 'Near Karol Bagh metro',
        spotNumber: 'P-4',
      },
      coords: { lat: 28.6519, lng: 77.1909 },
      accessMethod: 'guard',
      accessNotes: 'Show your booking code at the society gate and park in slot P-4.',
      description: 'Gated society parking two minutes from Karol Bagh metro and Ajmal Khan Road market. Guard on duty all day.',
      nearby: ['Karol Bagh metro', 'Ajmal Khan Road market'],
    },
  },
  {
    phone: '+919000000102',
    fullName: 'Priya Khanna',
    verified: true,
    listing: {
      pincode: '122018',
      location: { area: 'Sohna Road', district: 'Gurugram', state: 'Haryana' },
      pics: ['basement-3'],
      spaceType: 'basement',
      count: 1,
      vehicleSize: 'suv',
      covered: true,
      wellLit: true,
      cctv: true,
      evCharger: true,
      evShare: true,
      bookingType: 'all',
      availability: { schedule: 'always' },
      multiEntry: true,
      prices: rates(220),
      cancellation: 'moderate',
      address: {
        line1: 'Tower 5, Flat 1102',
        building: 'Vatika City',
        street: 'Sohna Road, Sector 49',
        landmark: 'Near Omaxe Celebration Mall',
        spotNumber: 'B1-58',
      },
      coords: { lat: 28.4113, lng: 77.0438 },
      accessMethod: 'guard',
      accessNotes: 'Tell the guard you have a SpareSpot booking for B1-58 and show your code.',
      description: 'Covered basement bay in a gated society on Sohna Road with an EV charger. Close to Omaxe Celebration Mall.',
      nearby: ['Omaxe Celebration Mall', 'Subhash Chowk'],
    },
  },
  {
    phone: '+919000000103',
    fullName: 'Arjun Bhatia',
    listing: {
      pincode: '110048',
      location: { area: 'Greater Kailash 1', district: 'South Delhi', state: 'Delhi' },
      pics: ['greater-kailash-1'],
      spaceType: 'driveway',
      count: 1,
      vehicleSize: 'sedan',
      covered: false,
      wellLit: false,
      cctv: false,
      evCharger: false,
      bookingType: 'all',
      availability: { schedule: 'always' },
      multiEntry: true,
      prices: rates(250),
      cancellation: 'flexible',
      address: { line1: 'M-84, Ground Floor', street: 'M Block, Greater Kailash 1', landmark: 'Near M Block Market', spotNumber: 'Gate 2' },
      coords: { lat: 28.5504, lng: 77.2381 },
      accessMethod: 'open',
      accessNotes: 'Park in front of gate 2, the grey gate.',
      description: 'Driveway of an independent house in M Block, a short walk from GK 1 M Block Market and Kailash Colony metro.',
      nearby: ['GK 1 M Block Market', 'Kailash Colony metro'],
    },
  },
  ...NEARBY_HOSTS,
]

// Demo review ratings (mostly happy, a few mixed) and comments for each star rating.
const REVIEW_RATINGS = [5, 4, 5, 5, 3, 4, 5, 4, 2, 5, 4, 5]
const REVIEW_COMMENTS = {
  5: [
    'Exactly as described. Easy to find, and the host was very helpful.',
    'Safe, clean spot and very close to my office. Will book again.',
    'Smooth entry with the booking code. Saved me a lot of time looking for parking.',
    'Great location and plenty of space for my SUV. Highly recommended.',
  ],
  4: [
    'Good spot and fair price. The entrance was a little hard to find the first time.',
    'Convenient and safe. The lane is narrow, but parking was easy enough.',
    'Nice covered space. Would be perfect with a bit more lighting at night.',
  ],
  3: ['Decent spot, but it took a while to get the gate opened.', 'Okay for a few hours. The space is tight for bigger cars.'],
  2: ['Another car was partly in my space when I arrived. The host sorted it out, but it took time.'],
  1: ['The space was not available when I arrived.'],
}

/** Drivers who booked the user's spaces. */
const DEMO_DRIVERS = [
  { phone: '+919000000201', fullName: 'Aman Verma', vehicle: 'DL3CAB4521' },
  { phone: '+919000000202', fullName: 'Sneha Arora', vehicle: 'DL4CAF7788' },
  { phone: '+919000000203', fullName: 'Vikram Singh', vehicle: 'HR26DK1093' },
  { phone: '+919000000204', fullName: 'Neha Gupta', vehicle: 'DL8CX2210' },
  { phone: '+919000000205', fullName: 'Rahul Das', vehicle: 'HR55AB6634' },
  { phone: '+919000000206', fullName: 'Fatima Shaikh', vehicle: 'DL1CZ9012' },
]
const DEMO_PHONES = [...DEMO_HOSTS, ...DEMO_DRIVERS].map((u) => u.phone)

// ——— Time helpers (bookings are placed in IST, inside each space's opening hours) ———
const HOUR = 3_600_000
const DAY = 24 * HOUR
const IST = 5.5 * HOUR
/** A Date at `hour`:00 IST, `days` days from today (IST). */
function istAt(days, hour) {
  const istNow = new Date(Date.now() + IST)
  const midnightUtcOfIstDay = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - IST
  return new Date(midnightUtcOfIstDay + days * DAY + hour * HOUR)
}

/**
 * Finds a slot of `hours` starting at `hour` IST near `days` from today that fits the space's hours and
 * doesn't clash with a slot already taken. Searches away from today (back for past bookings, forward for
 * upcoming ones) so past bookings stay in the past.
 */
function slotFor(spot, taken, days, hour, hours, direction) {
  for (let i = 0; i < 21; i++) {
    const d = days + i * direction
    for (const h of [hour, 9, 10, 14]) {
      const start = istAt(d, h)
      const end = new Date(start.getTime() + hours * HOUR)
      const clash = (taken.get(String(spot._id)) ?? []).some(([s, e]) => start < e && s < end)
      const wrongSide = direction < 0 ? end > new Date() : start < new Date()
      if (!clash && !wrongSide && !checkAvailability(spot.availability, start, end)) {
        taken.set(String(spot._id), [...(taken.get(String(spot._id)) ?? []), [start, end]])
        return { start, end }
      }
    }
  }
  return null
}

/** A booking doc plus its payment, priced exactly like a real booking. */
function makeBooking(spot, driverId, vehicleNo, { start, end }, status) {
  const price = priceBooking(spot, start, end)
  const booking = {
    _id: new mongoose.Types.ObjectId(),
    spotId: spot._id,
    driverId,
    vehicleNo,
    start,
    end,
    amount: price.amount,
    driverFee: price.driverFee,
    commission: price.commission,
    hostEarning: price.hostEarning,
    otp: generateOtp(),
    status,
    isDemo: true,
    createdAt: new Date(Math.min(start.getTime() - 2 * DAY, Date.now() - HOUR)),
    ...(status === 'completed' && { checkedInAt: start, checkedOutAt: end }),
    ...(status === 'active' && { checkedInAt: start }),
  }
  const payment = {
    bookingId: booking._id,
    razorpayOrderId: `demo_order_${booking._id}`,
    paymentId: `demo_pay_${booking._id}`,
    amount: price.total,
    status: status === 'cancelled' ? 'refunded' : 'paid',
    payoutStatus: status === 'completed' && end < new Date(Date.now() - 2 * DAY) ? 'paid' : status === 'cancelled' ? 'on_hold' : 'pending',
    createdAt: booking.createdAt,
  }
  return { booking, payment }
}

/** A finished month-long booking for a monthly-only space (priced at its monthly rate). `k` picks which past month. */
function makeMonthlyBooking(spot, driverId, vehicleNo, k) {
  const start = istAt(-95 + k * 31, 9)
  const end = new Date(start.getTime() + 30 * DAY)
  const amount = spot.pricePerMonth
  const commission = Math.round(amount * HOST_COMMISSION_RATE * 100) / 100
  const booking = {
    _id: new mongoose.Types.ObjectId(),
    spotId: spot._id,
    driverId,
    vehicleNo,
    start,
    end,
    amount,
    driverFee: DRIVER_FEE,
    commission,
    hostEarning: Math.round((amount - commission) * 100) / 100,
    otp: generateOtp(),
    status: 'completed',
    isDemo: true,
    createdAt: new Date(start.getTime() - 3 * DAY),
    checkedInAt: start,
    checkedOutAt: end,
  }
  const payment = {
    bookingId: booking._id,
    razorpayOrderId: `demo_order_${booking._id}`,
    paymentId: `demo_pay_${booking._id}`,
    amount: amount + DRIVER_FEE,
    status: 'paid',
    payoutStatus: 'paid',
    createdAt: booking.createdAt,
  }
  return { booking, payment }
}

// ——— Script ———
const args = process.argv.slice(2)
const mobile = (args[args.indexOf('--mobile') + 1] ?? '').replace(/\D/g, '').slice(-10)
const remove = args.includes('--remove')
if (args.indexOf('--mobile') === -1 || !/^[6-9]\d{9}$/.test(mobile)) {
  console.error('Usage: npm run seed:demo -- --mobile <10-digit mobile number> [--remove]')
  process.exit(1)
}

const parseListing = (input) => listingSchema.parse({ pinStatus: 'valid', pricingMode: 'manual', photos: [], permission: true, goLive: 'asap', ...input })
// Dummy photos (client/public/demo-photos, CC0 from the WordPress.org photo directory). Each listing names its
// own (`pics`), and no photo is used for two spaces, so every place looks different.
const demoPhotos = (listing) => listing.pics.map((p) => `/demo-photos/${p}.jpg`)
const liveSpot = (input, hostId) => ({
  ...toSpot(parseListing(input), hostId),
  photos: demoPhotos(input),
  isDemo: true,
  status: 'approved',
  isListed: true,
})

/** Removes this account's demo data, then any demo hosts/drivers no seeded account uses any more. */
async function removeDemoData(user) {
  const mySpots = await Spot.find({ hostId: user._id }).select('_id').lean()
  const bookingFilter = { isDemo: true, $or: [{ driverId: user._id }, { spotId: { $in: mySpots.map((s) => s._id) } }] }
  const bookingIds = (await Booking.find(bookingFilter).select('_id').lean()).map((b) => b._id)
  // Also demo drivers' stays on the demo hosts' spaces (added so every demo space has reviews).
  const demoPeople = (await User.find({ phone: { $in: DEMO_PHONES }, isDemo: true }).select('_id').lean()).map((u) => u._id)
  const demoHostSpots = (await Spot.find({ hostId: { $in: demoPeople }, isDemo: true }).select('_id').lean()).map((s) => s._id)
  const extra = await Booking.find({ isDemo: true, driverId: { $in: demoPeople }, spotId: { $in: demoHostSpots } }).select('_id').lean()
  bookingIds.push(...extra.map((b) => b._id))
  const payments = await Payment.deleteMany({ bookingId: { $in: bookingIds } })
  await Review.deleteMany({ bookingId: { $in: bookingIds } })
  const bookings = await Booking.deleteMany({ _id: { $in: bookingIds } })
  const spots = await Spot.deleteMany({ hostId: user._id, isDemo: true })

  const demoUsers = await User.find({ phone: { $in: DEMO_PHONES }, isDemo: true })
    .select('_id')
    .lean()
  let users = 0
  for (const { _id } of demoUsers) {
    const hostSpots = (await Spot.find({ hostId: _id }).select('_id').lean()).map((s) => s._id)
    const stillUsed = await Booking.exists({ $or: [{ driverId: _id }, { spotId: { $in: hostSpots } }] })
    if (stillUsed) continue
    await Spot.deleteMany({ hostId: _id, isDemo: true })
    await User.deleteOne({ _id })
    users++
  }
  return { spots: spots.deletedCount, bookings: bookings.deletedCount, payments: payments.deletedCount, users }
}

await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'sparespot', serverSelectionTimeoutMS: 10000 })
try {
  const user = await User.findOne({ phone: `+91${mobile}` })
  if (!user) throw new Error(`No account with mobile ${mobile}. Log in on the website once to create it.`)
  const name = user.fullName || mobile

  const removed = await removeDemoData(user)
  for (const s of await Spot.find({ isDemo: true }).select('_id').lean()) await refreshSpotRating(s._id)
  if (remove) {
    console.log(
      `Removed from ${name}: ${removed.spots} demo spaces, ${removed.bookings} bookings, ${removed.payments} payments (and ${removed.users} demo users).`,
    )
  } else {
    // 1. The user's own spaces
    const mine = await Spot.insertMany(MY_LISTINGS.map((l) => liveSpot(l, user._id)))

    // 2. Demo hosts (with one space each) and demo drivers
    const upsertUser = (u) =>
      User.findOneAndUpdate(
        { phone: u.phone },
        { $set: { fullName: u.fullName, isDemo: true, roles: u.listing ? ['driver', 'host'] : ['driver'], kycStatus: u.verified ? 'verified' : 'none' } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      )
    const hosts = []
    for (const h of DEMO_HOSTS) {
      const host = await upsertUser(h)
      let spot = await Spot.findOne({ hostId: host._id, isDemo: true })
      if (!spot) spot = await Spot.create(liveSpot(h.listing, host._id))
      else if (String(spot.photos) !== String(demoPhotos(h.listing))) {
        spot.photos = demoPhotos(h.listing)
        await spot.save()
      }
      hosts.push(spot)
    }
    const drivers = []
    for (const d of DEMO_DRIVERS) drivers.push({ ...d, user: await upsertUser(d) })

    // Slots already taken on each spot, including other accounts' demo bookings on the shared demo hosts' spots.
    const taken = new Map()
    for (const b of await Booking.find({ spotId: { $in: hosts.map((s) => s._id) }, status: { $ne: 'cancelled' } }).lean())
      taken.set(String(b.spotId), [...(taken.get(String(b.spotId)) ?? []), [b.start, b.end]])

    const docs = []
    const add = (spot, driverId, vehicle, days, hour, hours, status) => {
      const dir = status === 'booked' ? 1 : -1
      const slot =
        status === 'active' ? { start: new Date(Date.now() - HOUR), end: new Date(Date.now() + 2 * HOUR) } : slotFor(spot, taken, days, hour, hours, dir)
      if (!slot || (status === 'active' && checkAvailability(spot.availability, slot.start, slot.end))) return
      docs.push(makeBooking(spot, driverId, vehicle, slot, status))
    }

    // 3. The user as a driver: their own car on other people's spaces
    const myCar = user.vehicles?.[0]?.number ?? 'DL3CAB1234'
    const [karolBagh, sohnaRoad, greaterKailash] = hosts
    add(karolBagh, user._id, myCar, 1, 10, 3, 'booked')
    add(sohnaRoad, user._id, myCar, 3, 9, 8, 'booked')
    add(greaterKailash, user._id, myCar, 8, 18, 2, 'booked')
    add(karolBagh, user._id, myCar, 0, 0, 0, 'active')
    add(sohnaRoad, user._id, myCar, -1, 11, 4, 'completed')
    add(karolBagh, user._id, myCar, -2, 15, 2, 'completed')
    add(greaterKailash, user._id, myCar, -6, 19, 3, 'completed')
    add(sohnaRoad, user._id, myCar, -12, 9, 9, 'completed')
    add(karolBagh, user._id, myCar, -19, 12, 5, 'completed')
    add(greaterKailash, user._id, myCar, -27, 10, 2, 'cancelled')
    add(sohnaRoad, user._id, myCar, -34, 8, 10, 'completed')
    add(karolBagh, user._id, myCar, -46, 17, 3, 'completed')

    // 4. Demo drivers booking the user's spaces (hourly and daily spaces only; monthly ones are booked differently)
    const bookable = mine.filter((s) => s.pricePerHour)
    const plan = [
      // [days from today, start hour, hours, status]
      [2, 9, 9, 'booked'],
      [4, 10, 3, 'booked'],
      [6, 8, 10, 'booked'],
      [11, 14, 4, 'booked'],
      [0, 0, 0, 'active'],
      [-1, 9, 8, 'completed'],
      [-1, 18, 3, 'completed'],
      [-2, 10, 6, 'completed'],
      [-2, 13, 2, 'completed'],
      [-4, 9, 9, 'completed'],
      [-5, 11, 4, 'completed'],
      [-7, 8, 10, 'completed'],
      [-9, 16, 3, 'cancelled'],
      [-11, 9, 7, 'completed'],
      [-14, 10, 5, 'completed'],
      [-17, 12, 3, 'completed'],
      [-21, 9, 9, 'completed'],
      [-26, 15, 2, 'completed'],
      [-31, 9, 8, 'completed'],
      [-38, 10, 4, 'completed'],
      [-45, 9, 9, 'completed'],
      [-52, 14, 3, 'completed'],
      [-60, 9, 6, 'completed'],
      [-70, 11, 4, 'completed'],
      [-82, 9, 8, 'completed'],
    ]
    const openAllDay = bookable.find(
      (s) => s.availability.windows.length === 7 && s.availability.windows.every((w) => w.start === '00:00' && w.end === '24:00'),
    )
    plan.forEach(([days, hour, hours, status], i) => {
      // Someone parked right now needs a space that's open right now
      const spot = status === 'active' ? openAllDay : bookable[i % bookable.length]
      const d = drivers[i % drivers.length]
      add(spot, d.user._id, d.vehicle, days, hour, hours, status)
    })
    // Every one of the user's own (non-demo) live spaces gets a little history too
    const real = await Spot.find({ hostId: user._id, isDemo: { $ne: true }, status: 'approved', isListed: true, pricePerHour: { $gt: 0 } })
    real.forEach((spot, i) => {
      add(spot, drivers[(i + 2) % drivers.length].user._id, drivers[(i + 2) % drivers.length].vehicle, -3 - i, 10, 4, 'completed')
      add(spot, drivers[(i + 3) % drivers.length].user._id, drivers[(i + 3) % drivers.length].vehicle, 5 + i, 9, 6, 'booked')
    })

    // Every demo space gets at least three finished stays by demo drivers, so each one has reviews.
    const finishedByDrivers = (spot) =>
      docs.filter((d) => String(d.booking.spotId) === String(spot._id) && d.booking.status === 'completed' && String(d.booking.driverId) !== String(user._id))
        .length
    ;[...mine, ...hosts].forEach((spot, si) => {
      for (let k = finishedByDrivers(spot); k < 3; k++) {
        const d = drivers[(si + k) % drivers.length]
        if (spot.pricePerHour) add(spot, d.user._id, d.vehicle, -15 - k * 9 - si, 10, 3, 'completed')
        else docs.push(makeMonthlyBooking(spot, d.user._id, d.vehicle, k))
      }
    })

    await Booking.insertMany(docs.map((d) => d.booking))
    await Payment.insertMany(docs.map((d) => d.payment))

    // 5. Reviews on finished bookings. Demo drivers rate all of theirs; the user's own past bookings
    // are left unrated except every other one, so "Rate this space" can be tried in My bookings.
    const finished = docs.map((d) => d.booking).filter((b) => b.status === 'completed')
    const reviews = []
    const usedComments = {}
    finished.forEach((b, i) => {
      const mine = String(b.driverId) === String(user._id)
      if (mine && i % 2 === 0) return
      const rating = REVIEW_RATINGS[i % REVIEW_RATINGS.length]
      const pool = REVIEW_COMMENTS[rating]
      // Never repeat a comment on the same space.
      const used = (usedComments[String(b.spotId)] ??= new Set())
      const text = [0, 1, 2, 3].map((k) => pool[(i + k) % pool.length]).find((c) => !used.has(c)) ?? ''
      used.add(text)
      reviews.push({
        spotId: b.spotId,
        bookingId: b._id,
        driverId: b.driverId,
        rating,
        comment: text,
        isDemo: true,
        createdAt: new Date(b.end.getTime() + 3 * HOUR),
      })
    })
    await Review.insertMany(reviews)
    // Every demo space's overall rating is the average of its reviews.
    for (const spot of [...mine, ...hosts]) await refreshSpotRating(spot._id)

    // Summary
    const asDriver = docs.filter((d) => String(d.booking.driverId) === String(user._id)).map((d) => d.booking)
    const myIds = new Set(mine.map((s) => String(s._id)))
    const asHost = docs.filter((d) => myIds.has(String(d.booking.spotId))).map((d) => d.booking)
    const count = (list, s) => list.filter((b) => b.status === s).length
    console.log(`Demo data for ${name} (replaced ${removed.spots} spaces, ${removed.bookings} bookings):`)
    console.log(`  • ${mine.length} of your spaces, live on the map:`)
    for (const s of mine) console.log(`      ${s.title} (${s.pincode}) — ${s.count} space${s.count > 1 ? 's' : ''}`)
    console.log(
      `  • ${asDriver.length} bookings you made: ${count(asDriver, 'booked')} upcoming, ${count(asDriver, 'active')} active, ${count(asDriver, 'completed')} past, ${count(asDriver, 'cancelled')} cancelled`,
    )
    console.log(
      `  • ${asHost.length} bookings on your spaces: ${count(asHost, 'booked')} upcoming, ${count(asHost, 'active')} active, ${count(asHost, 'completed')} past, ${count(asHost, 'cancelled')} cancelled`,
    )
    console.log(`  • ${hosts.length} spaces by demo hosts across Delhi and Gurugram`)
    console.log(`  • ${docs.length} payments, ${reviews.length} reviews`)
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
