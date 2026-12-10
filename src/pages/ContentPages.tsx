import { Link as RouterLink, useLocation } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Page, PageHeader } from '../components/common';
import { STALE_DAYS } from '../config';

const PAGES: { to: string; label: string }[] = [
  { to: '/about', label: 'How PerkPilot works' },
  { to: '/faq', label: 'Questions people ask' },
  { to: '/privacy', label: 'Your privacy' },
  { to: '/methodology', label: 'How we pick the best card' },
  { to: '/terms', label: 'Terms of use' },
  { to: '/disclaimer', label: 'The small print' },
  { to: '/cookies', label: 'Cookies and storage' },
];

function Content({ title, what, children }: { title: string; what: string; children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <Page>
      <PageHeader title={title} what={what} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card><CardContent>
            <Box sx={{ maxWidth: '70ch', '& h2': { typography: 'h2', mt: 3, mb: 1 }, '& h2:first-of-type': { mt: 0 }, '& p, & li': { typography: 'body1' }, '& p': { my: 1.5 }, '& ul, & ol': { pl: 3 } }}>{children}</Box>
          </CardContent></Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card component="nav" aria-label="More about PerkPilot">
            <List disablePadding>{PAGES.filter(p => p.to !== pathname).map(p => <ListItem key={p.to} disablePadding><ListItemButton component={RouterLink} to={p.to}><ListItemText primary={p.label} /></ListItemButton></ListItem>)}</List>
          </Card>
        </Grid>
      </Grid>
    </Page>
  );
}

export function AboutPage() {
  return (
    <Content title="How PerkPilot works" what="PerkPilot helps you get more from the credit cards you already have. It’s free.">
      <ol>
        <li><strong>Pick your cards.</strong> Tap the cards you have. They’re saved on your phone.</li>
        <li><strong>See which card to use.</strong> Tap what you’re buying, like groceries or gas. We show which of your cards pays you back the most.</li>
        <li><strong>Use your free money.</strong> Many cards give free money for things like Uber or food. We show it, and you tick it off when you use it.</li>
        <li><strong>Get reminders.</strong> Add reminders to your phone’s calendar so free money doesn’t run out.</li>
      </ol>
      <h2>Our promises</h2>
      <ul>
        <li>Free. No ads. No sign-up.</li>
        <li>No bank pays us. We don’t earn money when you get a card.</li>
        <li>Your cards stay on your phone. We never see them.</li>
        <li>We show where every number came from and when we last checked it.</li>
        <li>Card pictures belong to their issuers. We only link to them, and you can switch them off in More.</li>
      </ul>
      <p>We only cover US credit cards for now.</p>
    </Content>
  );
}

export function MethodologyPage() {
  return (
    <Content title="How we pick the best card" what="Here is how we do the math, in plain words.">
      <h2>Where the facts come from</h2>
      <p>We read each bank’s own website first, then check other trusted sites. A person reviews every change. Each card shows the date we last checked it. If it’s been more than {STALE_DAYS} days, we tell you. If we haven’t double-checked a card yet, we say so.</p>
      <h2>Which card gives the most back</h2>
      <p>Some cards give cash back. Some give points. We turn points into dollars so we can compare. Then we show how many dollars you get back for every $100 you spend.</p>
      <ul>
        <li>Example: a card gives 4 points for every $1 at restaurants. Each point is worth about 1.5¢. So you get about 6¢ for every $1, or <strong>$6 for every $100</strong>.</li>
        <li>Some bonuses stop after you spend a certain amount. We tell you when that happens.</li>
        <li>Some bonuses only count if you book on the bank’s travel website. We tell you that too.</li>
        <li>Some cards have bonus stores that change every 3 months. We only count them when they’re on.</li>
      </ul>
      <h2>What points are worth</h2>
      <p>Points can be worth more or less depending on how you use them. We use a careful, middle value. Cash back is always worth what it says.</p>
      <h2>Free money</h2>
      <p>We add up free money at full value: $10 every month counts as $120 a year. You only really get it if you use it.</p>
    </Content>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ['Is PerkPilot really free?', 'Yes. No ads, no paid version, and no bank pays us.'],
  ['Do I need to sign up?', 'No. Your cards are saved on your phone.'],
  ['How do I use my cards on another phone?', <>Go to <Link component={RouterLink} to="/backup">Save or move my cards</Link> and copy your secret link. Open it on the other phone.</>],
  ['I cleared my browser and my cards are gone.', <>Sorry! That’s how browsers work. If you saved a secret link or backup file, open it on the <Link component={RouterLink} to="/backup">backup page</Link>.</>],
  ['Why did you pick that card?', 'We pick the card that gives you the most dollars back for every $100, only from the cards you have. Tap “Why?” under the answer to see the math.'],
  ['What is “free money”?', 'Many cards give you money back for certain things, like $10 for Uber every month. If you don’t use it in time, it’s gone. We help you remember.'],
  ['What does “the month you got this card” mean?', 'Some free money comes back once a year, starting from when you opened the card. Tell us the month and year, and we’ll track it.'],
  ['Are the numbers always right?', 'We try hard, but banks change things often. Each card shows when we checked it. If you see a mistake, tap “Report a mistake” on the card page.'],
  ['Which cards are here?', 'US personal credit cards. Business cards and debit cards are not here yet.'],
];
export function FaqPage() {
  return (
    <Content title="Questions people ask" what="Quick answers. Tap a question to open it.">
      {FAQ.map(([q, a]) => (
        <Accordion key={q} disableGutters variant="outlined" sx={{ '&:not(:last-child)': { borderBottom: 0 } }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>{q}</Typography></AccordionSummary>
          <AccordionDetails><Typography>{a}</Typography></AccordionDetails>
        </Accordion>
      ))}
    </Content>
  );
}
