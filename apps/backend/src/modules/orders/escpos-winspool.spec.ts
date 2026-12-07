import { pickWindowsThermalPrinter, type WindowsPrinterInfo } from './escpos-winspool';

const SAMPLE_PRINTERS: WindowsPrinterInfo[] = [
  {
    name: 'Microsoft Print to PDF',
    port: 'PORTPROMPT:',
    driver: 'Microsoft Print To PDF',
    isDefault: true,
    isVirtual: true,
    isThermal: false,
  },
  {
    name: 'POS-80',
    port: 'COM5:',
    driver: 'POS-80 11.3.0.1',
    isDefault: false,
    isVirtual: false,
    isThermal: true,
    portAvailable: true,
    isInError: false,
    isOffline: false,
  },
  {
    name: 'Gprinter 80mm',
    port: 'COM7:',
    driver: 'POS-80 11.3.0.1',
    isDefault: false,
    isVirtual: false,
    isThermal: true,
    isBluetooth: true,
    portAvailable: true,
    isInError: false,
    isOffline: false,
  },
];

describe('pickWindowsThermalPrinter', () => {
  it('picks an explicit printerName when provided', () => {
    const picked = pickWindowsThermalPrinter(SAMPLE_PRINTERS, {
      printerName: 'Gprinter 80mm',
    });
    expect(picked?.name).toBe('Gprinter 80mm');
  });

  it('matches COM port override cleanly (ignoring trailing colon)', () => {
    const picked = pickWindowsThermalPrinter(SAMPLE_PRINTERS, {
      comPort: 'COM7',
    });
    expect(picked?.name).toBe('Gprinter 80mm');
  });

  it('skips virtual default printers like Print to PDF and picks healthy thermal printer', () => {
    const picked = pickWindowsThermalPrinter(SAMPLE_PRINTERS);
    expect(picked?.name).toBe('Gprinter 80mm');
  });

  it('skips broken default COM3/COM5 queues in auto mode and picks healthy Gprinter 80mm on COM7', () => {
    const printers: WindowsPrinterInfo[] = [
      {
        name: 'POS-80(copy of 2)',
        port: 'COM3:',
        driver: 'POS-80 11.3.0.1',
        isDefault: true,
        isVirtual: false,
        isThermal: true,
        portAvailable: false,
        isInError: true,
        isOffline: false,
      },
      {
        name: 'POS-80',
        port: 'COM5:',
        driver: 'POS-80 11.3.0.1',
        isDefault: false,
        isVirtual: false,
        isThermal: true,
        portAvailable: true,
        isInError: true,
        isOffline: false,
      },
      SAMPLE_PRINTERS[2],
    ];
    const picked = pickWindowsThermalPrinter(printers);
    expect(picked?.name).toBe('Gprinter 80mm');
  });

  it('prefers healthy non-virtual default printer when available', () => {
    const printers = SAMPLE_PRINTERS.map((p) => ({
      ...p,
      isDefault: p.name === 'POS-80',
    }));
    const picked = pickWindowsThermalPrinter(printers);
    expect(picked?.name).toBe('POS-80');
  });

  it('returns null if only virtual printers exist', () => {
    const picked = pickWindowsThermalPrinter([SAMPLE_PRINTERS[0]]);
    expect(picked).toBeNull();
  });
});
