"use client";

import { tx } from "@/platform/i18n/tx";
import {
  Form,
  Input,
  Select,
  Button,
  Card,
  Typography,
  Space,
  message,
} from "antd";
import { SaveOutlined, CloseOutlined } from "@ant-design/icons";
import { Programme, CreateProgramme, UpdateProgramme } from "@/lib/hooks/use-programmes";
import { useCycles } from "@/lib/hooks/use-cycles";

const { Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface AntdProgrammeFormProps {
  programme?: Programme;
  onSubmit: (data: CreateProgramme | UpdateProgramme) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function AntdProgrammeForm({ programme, onSubmit, onCancel, isLoading }: AntdProgrammeFormProps) {
  const [form] = Form.useForm();
  const { data: cyclesData } = useCycles();
  const cycles = cyclesData?.data || [];

  const handleSubmit = async (values: any) => {
    try {
      const dataToSubmit = programme ? values : { ...values, status: "active" as const };
      await onSubmit(dataToSubmit);
      message.success(programme ? tx("screens.components.academic.antdProgrammeForm.programmeModifieAvecSucces") : tx("screens.components.academic.antdProgrammeForm.programmeCreeAvecSucces"));
    } catch (error: any) {
      console.error("Erreur lors de la soumission:", error);
      if (error.errors) {
        error.errors.forEach((err: any) => {
          form.setFields([
            {
              name: err.path[0],
              errors: [err.message],
            },
          ]);
        });
      } else {
        message.error(tx("screens.common.erreurLorsDeLEnregistrement"));
      }
    }
  };

  return (
    <Card
      title={
        <Title level={4} style={{ margin: 0 }}>
          {programme ? tx("screens.components.academic.antdProgrammeForm.modifierLeProgramme") : tx("screens.components.academic.antdProgrammeForm.nouveauProgramme")}
        </Title>
      }
      style={{ maxWidth: 800, margin: "0 auto" }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          name: programme?.name || "",
          code: programme?.code || "",
          description: programme?.description || "",
          cycleId: programme?.cycleId || "",
        }}
        requiredMark={false}
      >
        <Form.Item
          label={tx("screens.components.academic.antdProgrammeForm.nomDuProgramme")}
          name="name"
          rules={[
            { required: true, message: tx("screens.components.academic.antdProgrammeForm.leNomDuProgrammeEstRequis") },
            { max: 100, message: tx("screens.components.academic.antdProgrammeForm.leNomNePeutPasDepasser") },
          ]}
        >
          <Input placeholder={tx("screens.components.academic.antdProgrammeForm.exSlamSolutionsLogicielles")} size="large" />
        </Form.Item>

        <Form.Item
          label={tx("screens.common.code")}
          name="code"
          rules={[
            { required: true, message: tx("screens.common.leCodeEstRequis") },
            { max: 20, message: tx("screens.components.academic.antdProgrammeForm.leCodeNePeutPasDepasser") },
          ]}
        >
          <Input placeholder={tx("screens.components.academic.antdProgrammeForm.exSlam")} size="large" />
        </Form.Item>

        <Form.Item
          label={tx("screens.common.cycle")}
          name="cycleId"
          rules={[
            { required: true, message: tx("screens.common.leCycleEstRequis") },
            {
              validator: (_, value) => {
                if (value === "no-cycles") {
                  return Promise.reject(new Error(tx("screens.components.academic.antdProgrammeForm.veuillezSelectionnerUnCycleValide")));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Select
            size="large"
            placeholder={tx("screens.components.academic.antdProgrammeForm.selectionnerUnCycle")}
            showSearch
            filterOption={(input, option) =>
              String(option?.children || "").toLowerCase().includes(input.toLowerCase())
            }
          >
            {cycles.length > 0 ? (
              cycles.map((cycle) => (
                <Option key={cycle.id} value={cycle.id}>
                  {cycle.name}
                </Option>
              ))
            ) : (
              <Option value="no-cycles" disabled>
                {tx("screens.common.aucunCycleDisponible")}
              </Option>
            )}
          </Select>
        </Form.Item>

        <Form.Item label={tx("screens.common.description")} name="description">
          <TextArea placeholder={tx("screens.components.academic.antdProgrammeForm.descriptionDuProgramme")} rows={4} size="large" />
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={onCancel} size="large" icon={<CloseOutlined />}>
              {tx("screens.common.annuler")}
            </Button>
            <Button type="primary" htmlType="submit" loading={isLoading} size="large" icon={<SaveOutlined />}>
              {isLoading ? tx("screens.common.enregistrement") : tx("screens.common.enregistrer")}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Card>
  );
}
