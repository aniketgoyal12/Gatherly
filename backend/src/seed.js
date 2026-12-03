import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import {
  User,
  Venue,
  Event,
  Registration,
  Ticket,
  Payment,
  Budget,
  Task,
  EventStaff,
  Notification,
  Vendor,
  Tender,
  TenderBid,
  TenderQuestion,
  VendorReview,
} from './models/index.js';
import { hashToken } from './utils/hashQr.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    console.log('\n=============================================');
    console.log('🌱 Starting Gatherly Database Seeding Process');
    console.log('=============================================\n');

    await connectDB();

    // 1. Clean existing seed collections
    console.log('[1/7] Cleaning existing test collections...');
    await Promise.all([
      User.deleteMany({}),
      Venue.deleteMany({}),
      Event.deleteMany({}),
      Registration.deleteMany({}),
      Ticket.deleteMany({}),
      Payment.deleteMany({}),
      Budget.deleteMany({}),
      Task.deleteMany({}),
      EventStaff.deleteMany({}),
      Notification.deleteMany({}),
      Vendor.deleteMany({}),
      Tender.deleteMany({}),
      TenderBid.deleteMany({}),
      TenderQuestion.deleteMany({}),
      VendorReview.deleteMany({}),
    ]);
    console.log('  ✓ Collections cleared successfully.');

    // 2. Create standard password hash for all seed accounts: "Password@123"
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash('Password@123', salt);

    // 3. Create 4 Seed Users (1 per role)
    console.log('[2/7] Seeding 4 role-based user accounts...');
    const users = await User.create([
      {
        name: 'Super Admin',
        email: 'admin@gatherly.com',
        phone: '+91 98111 00001',
        passwordHash,
        role: 'super_admin',
        interests: ['platform_governance', 'analytics', 'moderation'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
      {
        name: 'Aarav Sharma (Organizer)',
        email: 'organizer@gatherly.com',
        phone: '+91 98222 00002',
        passwordHash,
        role: 'organizer',
        interests: ['tech', 'music', 'conferences'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
      {
        name: 'Rohan Verma (Attendee)',
        email: 'attendee@gatherly.com',
        phone: '+91 98333 00003',
        passwordHash,
        role: 'attendee',
        interests: ['tech', 'hackathons', 'ai'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
      {
        name: 'Priya Singh (Staff Scanner)',
        email: 'staff@gatherly.com',
        phone: '+91 98444 00004',
        passwordHash,
        role: 'staff',
        interests: ['event_operations', 'security'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
      {
        name: 'Apex Turnkey Productions',
        email: 'vendor@gatherly.com',
        phone: '+91 98555 00005',
        passwordHash,
        role: 'vendor',
        interests: ['turnkey_events', 'stage_av', 'catering'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
      {
        name: 'Nova Stage & Hospitality',
        email: 'vendor2@gatherly.com',
        phone: '+91 98666 00006',
        passwordHash,
        role: 'vendor',
        interests: ['stage_av', 'decor', 'security'],
        accountStatus: 'active',
        isEmailVerified: true,
      },
    ]);

    const [adminUser, organizerUser, attendeeUser, staffUser, vendorUser1, vendorUser2] = users;
    console.log('  ✓ Seed users created with password: Password@123');

    // 4. Create Venues (with city & GeoJSON coordinates for Events Near Me)
    console.log('[3/7] Seeding venues...');
    const venues = await Venue.create([
      {
        name: 'Pragati Convention Grand Hall',
        address: 'Pragati Maidan, Mathura Road, New Delhi',
        city: 'New Delhi',
        coordinates: { type: 'Point', coordinates: [77.2425, 28.6186] },
        capacity: 1200,
        facilities: ['High-Speed WiFi', 'Central AC', 'AV Setup', 'VIP Lounge', 'Parking'],
      },
      {
        name: 'Tech Auditorium Block A',
        address: 'Campus Complex, Hauz Khas, New Delhi',
        city: 'New Delhi',
        coordinates: { type: 'Point', coordinates: [77.1926, 28.5450] },
        capacity: 500,
        facilities: ['Stage Projector', 'Surround Sound', 'Wheelchair Accessible', 'Cafeteria'],
      },
      {
        name: 'Noida Expo & Innovation Arena',
        address: 'Sector 62 Knowledge Park, Noida',
        city: 'Noida',
        coordinates: { type: 'Point', coordinates: [77.3653, 28.6279] },
        capacity: 800,
        facilities: ['High-Speed WiFi', 'Expo Booths', 'Food Court', 'Parking'],
      },
      {
        name: 'Indiranagar Maker Space',
        address: '100 Feet Road, Indiranagar, Bengaluru',
        city: 'Bengaluru',
        coordinates: { type: 'Point', coordinates: [77.6408, 12.9784] },
        capacity: 300,
        facilities: ['Fiber Internet', 'Workshop Benches', 'Coffee Bar'],
      },
    ]);
    const [venueGrand, venueAuditorium, venueNoida, venueBengaluru] = venues;
    console.log('  ✓ 4 Geo-indexed Venues created (New Delhi, Noida, Bengaluru).');

    // 5. Create Realistic Sample Events
    console.log('[4/7] Seeding sample events...');
    const now = new Date();
    const futureDate1 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days ahead
    const futureDate2 = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000); // 14 days ahead
    const futureDate3 = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000); // 21 days ahead
    const futureDate4 = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000); // 10 days ahead
    const futureDate5 = new Date(now.getTime() + 18 * 24 * 60 * 60 * 1000); // 18 days ahead

    const events = await Event.create([
      {
        title: 'Gatherly National AI & Web3 Hackathon 2026',
        description: 'A 36-hour flagship hackathon bringing together top collegiate engineers to build agentic AI systems.',
        category: 'Technology',
        organizerId: organizerUser._id,
        venueId: venueGrand._id,
        startDate: futureDate1,
        endDate: new Date(futureDate1.getTime() + 36 * 60 * 60 * 1000),
        capacity: 400,
        ticketPrice: 499, // Paid event
        bannerUrl: '/posters/ai-hackathon.webp',
        status: 'published',
        approvedBy: adminUser._id,
      },
      {
        title: 'Campus Indie Music Festival 2026',
        description: 'An evening of live unplugged music, open mic, food trucks, and indie collegiate bands.',
        category: 'Music & Arts',
        organizerId: organizerUser._id,
        venueId: venueAuditorium._id,
        startDate: futureDate2,
        endDate: new Date(futureDate2.getTime() + 6 * 60 * 60 * 1000),
        capacity: 300,
        ticketPrice: 0, // Free event!
        bannerUrl: '/posters/indie-music-fest.webp',
        status: 'published',
        approvedBy: adminUser._id,
      },
      {
        title: 'Noida DevOps & Cloud Native Summit',
        description: 'Hands-on Kubernetes, FastAPI scaling, and observability workshops for engineering teams in NCR.',
        category: 'Workshops',
        organizerId: organizerUser._id,
        venueId: venueNoida._id,
        startDate: futureDate4,
        endDate: new Date(futureDate4.getTime() + 7 * 60 * 60 * 1000),
        capacity: 250,
        ticketPrice: 299,
        bannerUrl: '/posters/devops-summit.webp',
        status: 'published',
        approvedBy: adminUser._id,
      },
      {
        title: 'Bengaluru Founders & Product Mixer',
        description: 'Evening lightning talks, product teardowns, and startup networking in Indiranagar.',
        category: 'Business',
        organizerId: organizerUser._id,
        venueId: venueBengaluru._id,
        startDate: futureDate5,
        endDate: new Date(futureDate5.getTime() + 4 * 60 * 60 * 1000),
        capacity: 150,
        ticketPrice: 0,
        bannerUrl: '/posters/founders-mixer.webp',
        status: 'published',
        approvedBy: adminUser._id,
      },
      {
        title: 'Inter-College Robotics League',
        description: 'Autonomous line follower and combat robot arena battles.',
        category: 'Technology',
        organizerId: organizerUser._id,
        venueId: venueGrand._id,
        startDate: futureDate3,
        endDate: new Date(futureDate3.getTime() + 8 * 60 * 60 * 1000),
        capacity: 250,
        ticketPrice: 199,
        bannerUrl: '/posters/robotics-league.webp',
        status: 'pending_approval', // Pending Super Admin approval
      },
    ]);

    const [eventHackathon, eventMusic] = events;
    console.log('  ✓ 5 Events created (4 Published across Delhi/Noida/Bengaluru, 1 Pending Approval).');

    // 6. Assign Staff to Events
    console.log('[5/7] Assigning staff gate duty...');
    await EventStaff.create([
      {
        eventId: eventHackathon._id,
        userId: staffUser._id,
        gate: 'Gate A - North Concourse',
      },
      {
        eventId: eventMusic._id,
        userId: staffUser._id,
        gate: 'Gate B - Main Entrance',
      },
    ]);
    console.log('  ✓ Staff member assigned to Hackathon & Music Fest.');

    // 7. Seed Registrations, Payments & QR Tickets for Attendee
    console.log('[6/7] Seeding registrations, payments, and QR tickets...');

    // A. Confirmed Paid Ticket for Hackathon
    const regPaid = await Registration.create({
      userId: attendeeUser._id,
      eventId: eventHackathon._id,
      ticketType: 'standard',
      bookingStatus: 'confirmed',
    });

    const payment = await Payment.create({
      registrationId: regPaid._id,
      amount: 499,
      currency: 'INR',
      gatewayOrderId: 'order_seed_demo_98214',
      gatewayPaymentId: 'pay_seed_demo_77182',
      paymentStatus: 'paid',
    });

    // Known QR Token for Testing Gate Scanner:
    const DEMO_VALID_QR_TOKEN = 'GATHERLY_DEMO_QR_VALID_TOKEN_123';
    const demoTokenHash = hashToken(DEMO_VALID_QR_TOKEN);

    const validTicket = await Ticket.create({
      registrationId: regPaid._id,
      tokenHash: demoTokenHash,
      ticketStatus: 'valid',
    });

    // B. Confirmed Free Ticket for Music Fest
    const regFree = await Registration.create({
      userId: attendeeUser._id,
      eventId: eventMusic._id,
      ticketType: 'free',
      bookingStatus: 'confirmed',
    });

    const DEMO_USED_QR_TOKEN = 'GATHERLY_DEMO_QR_USED_TOKEN_456';
    const usedTokenHash = hashToken(DEMO_USED_QR_TOKEN);

    // This ticket is already checked_in to test duplicate scanning!
    const usedTicket = await Ticket.create({
      registrationId: regFree._id,
      tokenHash: usedTokenHash,
      ticketStatus: 'checked_in',
      checkedInAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      checkedInBy: staffUser._id,
    });

    console.log('  ✓ 2 Tickets seeded:');
    console.log(`    - Valid Ticket Token (Ready to scan): "${DEMO_VALID_QR_TOKEN}"`);
    console.log(`    - Already-Used Ticket Token (To test duplicate rejection): "${DEMO_USED_QR_TOKEN}"`);

    // 8. Seed Budget & Tasks for Organizer
    console.log('[7/7] Seeding budget, tasks, and notifications...');
    await Budget.create({
      eventId: eventHackathon._id,
      totalBudget: 150000,
      expenseCategories: [
        { category: 'Venue & Power', allocatedAmount: 50000 },
        { category: 'Catering & Red Bull', allocatedAmount: 40000 },
        { category: 'Prizes & Swag', allocatedAmount: 45000 },
        { category: 'Contingency', allocatedAmount: 15000 },
      ],
      actualExpenses: [
        { title: 'Venue Advance Payment', amount: 30000, category: 'Venue & Power', recordedAt: new Date() },
        { title: 'Stickers & Lanyards Batch', amount: 12000, category: 'Prizes & Swag', recordedAt: new Date() },
      ],
    });

    await Task.create([
      {
        eventId: eventHackathon._id,
        assignedTo: staffUser._id,
        title: 'Setup Gate A QR Verification Scanner Desks',
        priority: 'high',
        status: 'pending',
        deadline: futureDate1,
      },
      {
        eventId: eventHackathon._id,
        assignedTo: staffUser._id,
        title: 'Check WiFi SSID & Power Extenders in Hall 1',
        priority: 'critical',
        status: 'in_progress',
        deadline: futureDate1,
      },
    ]);

    await Notification.create({
      userId: attendeeUser._id,
      title: 'Ticket Confirmed!',
      message: 'Your ticket for Gatherly National AI & Web3 Hackathon 2026 is confirmed.',
      type: 'ticket_confirmed',
    });

    // 9. Seed Vendor Organisation Profiles, Open Tenders, Sample Q&A & Bid
    console.log('[8/8] Seeding B2B vendor organisations and open event tenders...');
    const [vendorProfile1, vendorProfile2] = await Vendor.create([
      {
        userId: vendorUser1._id,
        companyName: 'Apex Turnkey Productions',
        tagline: 'Flagship tech summits, collegiate festivals & turnkey staging across India',
        registrationType: 'agency',
        serviceCategories: ['Full Event Management', 'Stage & AV', 'Catering & F&B', 'Security & Crowd Ops'],
        serviceCities: ['New Delhi', 'Noida', 'Gurugram', 'Bengaluru'],
        yearsOfExperience: 7,
        teamSize: 42,
        gstNumber: '07AABCA1234E1Z5',
        contactPhone: '+91 98555 00005',
        minProjectBudget: 50000,
        verificationStatus: 'verified',
        verifiedBy: adminUser._id,
        verifiedAt: now,
        rating: 4.8,
        reviewsCount: 6,
        completedContracts: 14,
        portfolioItems: [
          {
            title: 'India AI Builders Conclave 2025',
            eventType: 'Technology',
            city: 'New Delhi',
            approxBudget: 480000,
          },
        ],
      },
      {
        userId: vendorUser2._id,
        companyName: 'Nova Stage & Hospitality',
        tagline: 'Concert-grade line-array sound, P3 LED walls & executive catering',
        registrationType: 'av_production',
        serviceCategories: ['Stage & AV', 'Catering & F&B', 'Decor & Branding'],
        serviceCities: ['Noida', 'New Delhi'],
        yearsOfExperience: 5,
        teamSize: 24,
        gstNumber: '07AABCN5678F1Z2',
        contactPhone: '+91 98666 00006',
        minProjectBudget: 40000,
        verificationStatus: 'verified',
        verifiedBy: adminUser._id,
        verifiedAt: now,
        rating: 4.6,
        reviewsCount: 4,
        completedContracts: 9,
      },
    ]);

    const tenderEvents = await Event.create([
      {
        title: 'NCR Annual DevCon & Expo 2026',
        description:
          'Seeking experienced production partners for a 500-attendee developer summit with main stage LED, multi-track breakout audio, and all-day catering.',
        category: 'Technology',
        organizerId: organizerUser._id,
        venueId: null,
        startDate: new Date(now.getTime() + 25 * 86400000),
        endDate: new Date(now.getTime() + 26 * 86400000),
        capacity: 500,
        executionMode: 'tender',
        publicTicketingAfterAward: true,
        city: 'Noida',
        eventFormat: 'indoor',
        venueStatus: 'vendor_to_propose',
        ticketPrice: 0,
        bannerUrl: '/posters/devops-summit.webp',
        status: 'draft',
      },
      {
        title: 'Delhi Founders & Angel Gala Evening',
        description:
          'Private invite-only startup founder dinner and pitch showcase requiring turnkey stage, decor, lighting, and gourmet hospitality.',
        category: 'Business',
        organizerId: organizerUser._id,
        venueId: venueGrand._id,
        startDate: new Date(now.getTime() + 30 * 86400000),
        endDate: new Date(now.getTime() + 30 * 86400000 + 6 * 3600000),
        capacity: 220,
        executionMode: 'tender',
        publicTicketingAfterAward: false,
        city: 'New Delhi',
        eventFormat: 'indoor',
        venueStatus: 'host_has_venue',
        ticketPrice: 0,
        bannerUrl: '/posters/founders-mixer.webp',
        status: 'draft',
      },
    ]);

    const [devConEvent, galaEvent] = tenderEvents;

    const devConTender = await Tender.create({
      eventId: devConEvent._id,
      hostId: organizerUser._id,
      title: 'NCR Annual DevCon 2026 — Production & Catering RFP',
      city: 'Noida',
      biddingType: 'lot_wise',
      budgetMin: 200000,
      budgetMax: 520000,
      showBudgetToVendors: true,
      isSealedBid: false,
      bidDeadline: new Date(now.getTime() + 12 * 86400000),
      eligibility: { minYearsExperience: 2, gstRequired: true },
      status: 'open',
      requirements: [
        {
          title: 'Main Stage, P3 LED Backdrop & Sound Rig',
          serviceCategory: 'Stage & AV',
          specifications: '24x12ft raised stage, P3 LED wall, dual line-array PA, 4 cordless mics, and live tech engineer.',
          quantity: 1,
          unit: 'setup',
          targetBudget: 240000,
          deliverablesRequired: ['Stage Truss & Lighting', 'Sound Check', 'On-Site AV Engineer'],
          isMandatory: true,
        },
        {
          title: 'All-Day Delegates Catering (Veg & Non-Veg)',
          serviceCategory: 'Catering & F&B',
          specifications: 'Morning tea/snacks, hot executive buffet lunch, and evening filter coffee bar for 500 attendees.',
          quantity: 500,
          unit: 'plates',
          targetBudget: 210000,
          deliverablesRequired: ['Breakfast Counter', 'Buffet Lunch Setup', 'Service & Cleanup'],
          isMandatory: false,
        },
        {
          title: 'Gate Screening & Crowd Operations Crew',
          serviceCategory: 'Security & Crowd Ops',
          specifications: '10 uniformed entry supervisors, bag check barricading, and VIP speaker escort.',
          quantity: 10,
          unit: 'guards',
          targetBudget: 45000,
          deliverablesRequired: ['Entry Barricading', 'VIP Escort', 'Shift Supervision'],
          isMandatory: false,
        },
      ],
    });

    await Tender.create({
      eventId: galaEvent._id,
      hostId: organizerUser._id,
      title: 'Delhi Founders Gala — Turnkey Sealed-Bid Tender',
      city: 'New Delhi',
      biddingType: 'turnkey',
      budgetMin: 180000,
      budgetMax: 350000,
      showBudgetToVendors: true,
      isSealedBid: true,
      bidDeadline: new Date(now.getTime() + 15 * 86400000),
      eligibility: { minYearsExperience: 3, gstRequired: true },
      status: 'open',
      requirements: [
        {
          title: 'Turnkey Gala Stage, Acoustic Lounge & Dinner',
          serviceCategory: 'Full Event Management',
          specifications: 'Complete stage backdrop, warm acoustic lighting, branding standees, cocktail dinner for 220 guests.',
          quantity: 1,
          unit: 'package',
          targetBudget: 350000,
          deliverablesRequired: ['Ambient Lighting & Audio', 'VIP Dinner Buffet', 'Show Director'],
          isMandatory: true,
        },
      ],
    });

    await TenderQuestion.create({
      tenderId: devConTender._id,
      eventId: devConEvent._id,
      askedBy: vendorUser2._id,
      question: 'Should the proposed Noida venue also include dual backup DG power for the LED wall?',
      answer: 'Yes, please ensure at least 65 kVA dual DG backup is bundled into your venue + AV quotation.',
      answeredBy: organizerUser._id,
      answeredAt: now,
      isPublic: true,
    });

    const avLotId = devConTender.requirements[0]._id;
    const cateringLotId = devConTender.requirements[1]._id;
    await TenderBid.create({
      tenderId: devConTender._id,
      eventId: devConEvent._id,
      vendorId: vendorProfile2._id,
      vendorUserId: vendorUser2._id,
      coveredRequirementIds: [avLotId, cateringLotId],
      itemizedQuotes: [
        { requirementId: avLotId, quotedPrice: 225000, vendorRemarks: 'Includes P3 LED + 3-phase backup' },
        { requirementId: cateringLotId, quotedPrice: 195000, vendorRemarks: 'Full buffet + live coffee station' },
      ],
      quotedTotal: 420000,
      gstPercent: 18,
      proposedVenue: {
        venueName: 'Sector 62 Meridian Expo Convention Hall',
        address: 'Plot 21, Sector 62, Noida',
        capacity: 600,
        venueCostIncluded: true,
      },
      proposalPitch: 'Nova Stage has delivered 9 multi-track tech expos in NCR with concert-grade acoustics and hot catering.',
      exclusions: 'External keynote speaker travel excluded.',
      milestones: [
        { title: 'Advance Booking', percentage: 30, amount: 126000, dueTrigger: 'Upon Award' },
        { title: 'Rigging & Venue Handover', percentage: 40, amount: 168000, dueTrigger: '1 Day Before' },
        { title: 'Post-Event Closure', percentage: 30, amount: 126000, dueTrigger: 'After Event' },
      ],
      validUntil: new Date(now.getTime() + 20 * 86400000),
      status: 'submitted',
    });

    console.log('  ✓ 2 Verified Vendors, 2 Open Tenders, 1 Q&A, and 1 Competing Offer seeded.');

    console.log('\n=============================================');
    console.log('🎉 SEEDING COMPLETE! Test Credentials:');
    console.log('=============================================');
    console.log('Password for ALL accounts: Password@123\n');
    console.log('1. Super Admin: admin@gatherly.com');
    console.log('2. Organizer:   organizer@gatherly.com');
    console.log('3. Attendee:    attendee@gatherly.com');
    console.log('4. Staff:       staff@gatherly.com');
    console.log(`5. Vendor 1:    vendor@gatherly.com (${vendorProfile1.companyName})`);
    console.log(`6. Vendor 2:    vendor2@gatherly.com (${vendorProfile2.companyName})\n`);
    console.log('Testing QR Check-in:');
    console.log(`- Valid QR Token:   ${DEMO_VALID_QR_TOKEN} (Event: Hackathon)`);
    console.log(`- Duplicate Token:  ${DEMO_USED_QR_TOKEN} (Should return 409 Conflict)`);
    console.log('=============================================\n');

    process.exit(0);
  } catch (error) {
    console.error(`\n❌ Seeding failed with error: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

seedDatabase();
