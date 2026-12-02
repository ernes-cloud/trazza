import { Link } from 'react-router-dom';
import SeoHead from '@/components/SeoHead';
import { useTranslation } from 'react-i18next';
import { TrendingUp } from 'lucide-react';

const Section = ({ title, children }) => (
  <section className="mb-8">
    <h2 className="text-lg font-bold text-slate-900 mb-3">{title}</h2>
    <div className="text-sm text-slate-500 leading-relaxed space-y-2">{children}</div>
  </section>
);

const TermsPage = () => {
  const { t, i18n } = useTranslation();

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#faf9f7', color: '#0f172a' }}>
      <SeoHead path="/terms" title={t('terms.page_title')} description={t('terms.meta_description')} lang={i18n.language} />

      <header
        className="fixed top-0 w-full z-50 border-b"
        style={{ backgroundColor: 'rgba(250,249,247,0.92)', backdropFilter: 'blur(14px)', borderColor: 'rgba(15,23,42,0.12)' }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">Trazza</span>
          </Link>
          <Link to="/" className="text-sm text-slate-500 hover:text-slate-900 transition-colors">
            {t('terms.back')}
          </Link>
        </div>
      </header>

      <main className="pt-28 pb-20 px-6 max-w-3xl mx-auto">
        <h1 className="text-3xl font-black text-slate-900 mb-2">{t('terms.title')}</h1>
        <p className="text-xs text-slate-500 mb-10">{t('terms.last_updated')}</p>

        <Section title={t('terms.s1_title')}>
          <p>{t('terms.s1_p1')}</p>
        </Section>

        <Section title={t('terms.s2_title')}>
          <p>{t('terms.s2_p1')}</p>
          <p>{t('terms.s2_p2_pre')} <strong className="text-slate-900">{t('terms.s2_beta')}</strong>{t('terms.s2_p2_post')}</p>
        </Section>

        <Section title={t('terms.s3_title')}>
          <p>{t('terms.s3_p1_pre')} <strong className="text-slate-900">{t('terms.s3_p1_strong')}</strong></p>
          <p>{t('terms.s3_p2')}</p>
        </Section>

        <Section title={t('terms.s4_title')}>
          <p>{t('terms.s4_p1')}</p>
          <p>{t('terms.s4_p2')}</p>
        </Section>

        <Section title={t('terms.s5_title')}>
          <p>{t('terms.s5_p1')}</p>
          <p>{t('terms.s5_p2_pre')} <a href="mailto:hola@trazza.cloud" className="text-blue-600 hover:underline">hola@trazza.cloud</a>.</p>
        </Section>

        <Section title={t('terms.s6_title')}>
          <p>{t('terms.s6_intro')}</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>{t('terms.s6_l1')}</li>
            <li>{t('terms.s6_l2')}</li>
            <li>{t('terms.s6_l3')}</li>
            <li>{t('terms.s6_l4')}</li>
          </ul>
        </Section>

        <Section title={t('terms.s7_title')}>
          <p>{t('terms.s7_p1')}</p>
        </Section>

        <Section title={t('terms.s8_title')}>
          <p>{t('terms.s8_p1')}</p>
          <p>{t('terms.s8_p2')}</p>
        </Section>

        <Section title={t('terms.s9_title')}>
          <p>{t('terms.s9_p1')}</p>
        </Section>

        <Section title={t('terms.s10_title')}>
          <p>{t('terms.s10_p1')}</p>
        </Section>

        <Section title={t('terms.s11_title')}>
          <p>{t('terms.s11_p1_pre')} <a href="mailto:hola@trazza.cloud" className="text-blue-600 hover:underline">hola@trazza.cloud</a></p>
        </Section>
      </main>
    </div>
  );
};

export default TermsPage;
