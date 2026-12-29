import { TextGenerator } from './TextGenerator.js';
import { CHANNELS, PROGRAMS, TARGET_AUDIENCES } from '../../constants/domain.js';

function truncateAtWord(text, maxLen) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.55) {
    return sliced.slice(0, lastSpace).replace(/[,:;—-]+$/, '').trim();
  }
  return sliced.replace(/[,:;—-]+$/, '').trim();
}

function formatReadableDate(isoDate) {
  if (!isoDate) return 'Upcoming Date';
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function shortProgram(program) {
  const map = {
    'Online MBA': 'Online MBA',
    'Computer Science': 'Comp Sci',
    'Data Science': 'Data Science',
    'Business Administration': 'Business Admin',
    Engineering: 'Engineering',
    'Healthcare Management': 'Healthcare Mgmt',
  };
  return map[program] || program;
}

function programFocus(program) {
  const focus = {
    'Online MBA': 'strategic leadership, financial fluency, and executive decision-making designed around busy schedules',
    'Computer Science': 'systems architecture, modern software engineering, and applied computing fundamentals',
    'Data Science': 'machine learning, statistical modeling, and turning complex datasets into actionable insight',
    'Business Administration': 'management essentials, market strategy, operations, and cross-functional teamwork',
    Engineering: 'rigorous technical problem solving, hands-on design projects, and interdisciplinary innovation',
    'Healthcare Management': 'clinical operations, healthcare policy, quality improvement, and organizational leadership',
  };
  return focus[program] || 'academic excellence, applied projects, and faculty mentorship';
}

function audienceBenefit(audience) {
  const map = {
    'Undergraduate Students': 'Explore campus resources, degree pathways, and hands-on learning opportunities.',
    'Graduate Students': 'Dive deeper into curriculum structure, research opportunities, and faculty guidance.',
    'Working Professionals': 'Learn how flexible formats help you advance your education alongside your current role.',
    'International Students': 'Get practical guidance on program expectations, academic support, and admissions timelines.',
    'Career Changers': 'Discover foundational coursework, advising support, and project-based learning to pivot with confidence.',
  };
  return map[audience] || 'Connect directly with Connected University faculty and admissions advisors.';
}

/**
 * Mandatory offline TemplateGenerator.
 * Produces contextual, non-generic marketing copy with zero external dependencies.
 */
export class TemplateGenerator extends TextGenerator {
  constructor() {
    super('TemplateGenerator');
  }

  async generateAdCopy(campaign, channel) {
    const channelMeta = CHANNELS[channel] || {
      key: channel,
      label: channel,
      classification: 'PAID',
    };
    const readableDate = formatReadableDate(campaign.eventDate);
    const shortProg = shortProgram(campaign.program);
    const focus = programFocus(campaign.program);
    const audBenefit = audienceBenefit(campaign.audience);
    const extraNote = campaign.description ? ` ${truncateAtWord(campaign.description, 110)}.` : '';

    let headline = '';
    let description = '';
    let primaryText = '';
    let callToAction = 'Register Now';

    if (channel === 'google_search') {
      // Strictly <= 30 chars headline, <= 90 chars description
      headline = truncateAtWord(`${shortProg} ${campaign.eventType}`, 30);
      if (headline.length > 30) headline = headline.slice(0, 30).trim();

      const rawDesc = `Join Connected Univ on ${readableDate}. Explore ${campaign.program} for ${campaign.audience}. RSVP.`;
      description = truncateAtWord(rawDesc, 90);
      if (description.length > 90) description = description.slice(0, 90).trim();

      primaryText = `${campaign.title} — Connect with ${campaign.program} faculty on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}). Learn about curriculum, admissions steps, and Q&A.`;
      callToAction = 'Save Your Seat';
    } else if (channel === 'linkedin') {
      headline = `${campaign.program} ${campaign.eventType}: ${campaign.title}`;
      description = `Designed for ${campaign.audience}. Live session on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}).`;
      primaryText = `Advancing your expertise in ${campaign.program}? Join Connected University for "${campaign.title}" on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}). Explore ${focus}. ${audBenefit}${extraNote} Reserve your complimentary spot today.`;
      callToAction = 'Register for Session';
    } else if (channel === 'meta') {
      headline = `Explore ${campaign.program} at Connected University`;
      description = `${campaign.eventType} on ${readableDate} • Built for ${campaign.audience}`;
      primaryText = `Ready to take a closer look at ${campaign.program}? Join our live ${campaign.eventType.toLowerCase()}, "${campaign.title}", on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}). Hear from faculty, preview coursework, and ask your admissions questions live.${extraNote}`;
      callToAction = 'RSVP Today';
    } else if (channel === 'retargeting') {
      headline = `Still Interested in ${campaign.program}?`;
      description = `Don't miss "${campaign.title}" on ${readableDate}. Complete your registration in under a minute.`;
      primaryText = `You recently explored ${campaign.program} at Connected University. Seats are open for our ${campaign.eventType.toLowerCase()} on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}). ${audBenefit} Finish registering to receive your calendar invite.`;
      callToAction = 'Complete Registration';
    } else if (channel === 'email') {
      headline = `You're Invited: ${campaign.title} (${campaign.program})`;
      description = `Join Connected University's ${campaign.eventType.toLowerCase()} on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}).`;
      primaryText = `Hello future Connected University scholar,\n\nWe invite you to our upcoming ${campaign.eventType.toLowerCase()}: "${campaign.title}" focused on ${campaign.program}.\n\nDate & Time: ${readableDate} at ${campaign.eventTime} (${campaign.timezone})\nDesigned For: ${campaign.audience}\n\nDuring the session, you will explore ${focus}, review admissions criteria, and participate in live Q&A with faculty and advisors.${extraNote}\n\nWarm regards,\nConnected University Marketing & Events Team`;
      callToAction = 'Confirm Your Spot';
    } else {
      // organic_social
      headline = `Upcoming ${campaign.eventType}: ${campaign.program}`;
      description = `Join us ${readableDate} at ${campaign.eventTime} (${campaign.timezone}). Open to ${campaign.audience}.`;
      primaryText = `Mark your calendar! Connected University is hosting "${campaign.title}" — a ${campaign.eventType.toLowerCase()} tailored for ${campaign.audience} interested in ${campaign.program}. Tune in on ${readableDate} at ${campaign.eventTime} (${campaign.timezone}) to explore ${focus} and ask questions live. Link in bio to register!`;
      callToAction = 'Learn More & RSVP';
    }

    return {
      content: {
        channel,
        channelLabel: channelMeta.label,
        headline,
        description,
        primaryText,
        callToAction,
        targetAudience: campaign.audience,
        metadata: {
          classification: channelMeta.classification,
          eventType: campaign.eventType,
          program: campaign.program,
          eventDate: campaign.eventDate,
          eventTime: campaign.eventTime,
          timezone: campaign.timezone,
          headlineLength: headline.length,
          descriptionLength: description.length,
        },
      },
      generatedBy: this.name,
      fallbackUsed: false,
      generationNote: 'Generated offline using contextual Connected University templates.',
    };
  }

  async generateLandingPage(campaign) {
    const readableDate = formatReadableDate(campaign.eventDate);
    const focus = programFocus(campaign.program);
    const audBenefit = audienceBenefit(campaign.audience);

    return {
      content: {
        heroHeading: campaign.title,
        subheading: `Join Connected University's ${campaign.eventType} to explore ${campaign.program} — thoughtfully designed for ${campaign.audience}.`,
        eventDetails: {
          eventType: campaign.eventType,
          program: campaign.program,
          date: readableDate,
          rawDate: campaign.eventDate,
          time: campaign.eventTime,
          timezone: campaign.timezone,
          format:
            campaign.eventType === 'Campus Tour' || campaign.eventType === 'Open House'
              ? 'On-Campus / Hybrid Experience'
              : 'Live Interactive Online Event',
          registrationUrl: campaign.registrationUrl || `https://connected.example.edu/events/${campaign.program.toLowerCase().replace(/\s+/g, '-')}`,
        },
        programIntroduction:
          campaign.description && campaign.description.trim().length > 0
            ? `${campaign.description.trim()} Our ${campaign.program} program emphasizes ${focus}.`
            : `Connected University's ${campaign.program} program emphasizes ${focus}. During this ${campaign.eventType.toLowerCase()}, faculty and advisors will walk you through curriculum milestones, learning format, and admissions application steps.`,
        benefits: [
          `Hear directly from ${campaign.program} faculty about curriculum and applied learning projects.`,
          audBenefit,
          `Understand admissions requirements, application timelines, and available scholarship information.`,
          `Participate in a dedicated live Q&A session tailored to ${campaign.audience}.`,
        ],
        ctaLabel: 'Register for This Event',
        ctaNote: 'Registration is free and takes less than 2 minutes. Calendar details will be emailed upon sign-up.',
        footer: `© ${new Date().getFullYear()} Connected University. All program descriptions are informational and do not constitute an offer of admission or specific post-graduation outcomes.`,
      },
      generatedBy: this.name,
      fallbackUsed: false,
      generationNote: 'Generated offline using contextual Connected University templates.',
    };
  }

  async generateRegistrationForm(campaign) {
    return {
      content: {
        formTitle: `Register: ${campaign.title}`,
        formSubtitle: `${campaign.eventType} • ${campaign.program} • ${formatReadableDate(campaign.eventDate)} at ${campaign.eventTime} (${campaign.timezone})`,
        fields: [
          {
            name: 'firstName',
            label: 'First Name',
            type: 'text',
            required: true,
            placeholder: 'Enter your first name',
          },
          {
            name: 'lastName',
            label: 'Last Name',
            type: 'text',
            required: true,
            placeholder: 'Enter your last name',
          },
          {
            name: 'email',
            label: 'Email Address',
            type: 'email',
            required: true,
            placeholder: 'you@example.edu',
          },
          {
            name: 'programOfInterest',
            label: 'Program of Interest',
            type: 'select',
            required: true,
            defaultValue: campaign.program,
            options: PROGRAMS,
          },
          {
            name: 'studentCategory',
            label: 'Student Category',
            type: 'select',
            required: true,
            defaultValue: campaign.audience,
            options: TARGET_AUDIENCES,
          },
        ],
        emailConsent: {
          name: 'emailMarketingConsent',
          label: 'Optional Email Marketing Updates',
          type: 'checkbox',
          required: false,
          defaultChecked: false,
          consentLanguage: `Yes, I would like to receive optional promotional emails from Connected University about ${campaign.program} events, news, and program updates. I understand that consent is not required to register for this event and I can unsubscribe at any time.`,
        },
        submitLabel: 'Complete Event Registration',
        privacyNote:
          'We use your registration details to send event access information and reminders. Marketing emails are strictly optional.',
      },
      generatedBy: this.name,
      fallbackUsed: false,
      generationNote: 'Generated offline using contextual Connected University templates.',
    };
  }
}
