import PublicToolShell from '@/components/public/PublicToolShell';
import AverageCostCalculator from '@/components/public/AverageCostCalculator';

const AverageCostCalculatorPage = () => (
  <PublicToolShell ns="avg_calc" path="/calculadora-precio-medio">
    <AverageCostCalculator />
  </PublicToolShell>
);

export default AverageCostCalculatorPage;
