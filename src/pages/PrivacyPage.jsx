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

const PrivacyPage = () => {
  const { t, i18n } = useTranslation();

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#faf9f7', color: '#0f172a' }}>
      <SeoHead path="/privacy" title={t('privacy.page_title')} description={t('privacy.meta_description')} lang={i18n.language} />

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
            {t('privacy.back')}
          </Link>
        </div>
      </header>

      <main className="pt-28 pb-20 px-6 max-w-3xl mx-auto">
        <h1 className="text-3xl font-black text-slate-900 mb-2">{t('privacy.title')}</h1>
        <p className="text-xs text-slate-500 mb-10">{t('privacy.last_updated')}</p>

        <Section title={t('privacy.s1_title')}>
          <p>{t('privacy.s1_p1_pre')} <strong className="text-slate-900">Trazza</strong> {t('privacy.s1_p1_post')}</p>
          <p>{t('privacy.s1_p2_pre')} <a href="mailto:privacy@trazza.cloud" className="text-blue-600 hover:underline">privacy@trazza.cloud</a></p>
        </Section>

        <Section title={t('privacy.s2_title')}>
          <p>{t('privacy.s2_intro')}</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>{t('privacy.s2_l1')}</li>
            <li>{t('privacy.s2_l2')}</li>
            <li>{t('privacy.s2_l3')}</li>
            <li>{t('privacy.s2_l4')}</li>
            <li>{t('privacy.s2_l5')}</li>
          </ul>
          <p>{t('privacy.s2_local_tools')}</p>
        </Section>

        <Section title={t('privacy.s3_title')}>
          <p>{t('privacy.s3_intro')}</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>{t('privacy.s3_l1')}</li>
            <li>{t('privacy.s3_l2')}</li>
            <li>{t('privacy.s3_l3')}</li>
            <li>{t('privacy.s3_l4')}</li>
          </ul>
          <p>{t('privacy.s3_p2')}</p>
        </Section>

        <Section title={t('privacy.s4_title')}>
          <p>{t('privacy.s4_p1')}</p>
        </Section>

        <Section title={t('privacy.s5_title')}>
          <p>{t('privacy.s5_p1_pre')} <strong className="text-slate-900">Supabase</strong> {t('privacy.s5_p1_post')}</p>
          <p>{t('privacy.s5_p2')}</p>
        </Section>

        {/* Encargados del tratamiento. Va después del almacenamiento porque la
            pregunta que sigue a "¿dónde viven mis datos?" es "¿quién más los
            ve?". La lista tiene que cuadrar con el código: si se añade o se
            quita un proveedor (hoy Supabase, Groq, Yahoo/EODHD), se cambia
            aquí en el mismo commit. */}
        <Section title={t('privacy.third_title')}>
          <p>{t('privacy.third_intro')}</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li><strong className="text-slate-900">{t('privacy.third_l1_label')}</strong> {t('privacy.third_l1_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.third_l2_label')}</strong> {t('privacy.third_l2_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.third_l3_label')}</strong> {t('privacy.third_l3_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.third_l4_label')}</strong> {t('privacy.third_l4_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.third_l5_label')}</strong> {t('privacy.third_l5_text')}</li>
          </ul>
          <p>{t('privacy.third_note')}</p>
        </Section>

        <Section title={t('privacy.s6_title')}>
          <p>{t('privacy.s6_p1')}</p>
        </Section>

        <Section title={t('privacy.s7_title')}>
          <p>{t('privacy.s7_intro')}</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li><strong className="text-slate-900">{t('privacy.s7_l1_label')}</strong> {t('privacy.s7_l1_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.s7_l2_label')}</strong> {t('privacy.s7_l2_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.s7_l3_label')}</strong> {t('privacy.s7_l3_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.s7_l4_label')}</strong> {t('privacy.s7_l4_text')}</li>
            <li><strong className="text-slate-900">{t('privacy.s7_l5_label')}</strong> {t('privacy.s7_l5_text')}</li>
          </ul>
          <p>{t('privacy.s7_p2_pre')} <a href="mailto:privacy@trazza.cloud" className="text-blue-600 hover:underline">privacy@trazza.cloud</a>.</p>
        </Section>

        <Section title={t('privacy.s8_title')}>
          <p><strong className="text-slate-900">{t('privacy.s8_essential_label')}</strong> {t('privacy.s8_essential_text')}</p>
          <p><strong className="text-slate-900">{t('privacy.s8_analytics_label')}</strong> {t('privacy.s8_analytics_text')}</p>
        </Section>

        <Section title={t('privacy.s9_title')}>
          <p>{t('privacy.s9_p1')}</p>
        </Section>

        <Section title={t('privacy.s10_title')}>
          <p>{t('privacy.s10_p1_pre')} <a href="mailto:privacy@trazza.cloud" className="text-blue-600 hover:underline">privacy@trazza.cloud</a></p>
          <p>{t('privacy.s10_p2_pre')} <strong className="text-slate-900">{t('privacy.s10_p2_agency')}</strong> {t('privacy.s10_p2_post')}</p>
        </Section>
      </main>
    </div>
  );
};

export default PrivacyPage;
