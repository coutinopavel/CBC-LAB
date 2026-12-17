import React, { useState } from 'react';
import './FormRenderer.css';

interface FormFieldBase {
  id: string;
  etiqueta: string;
  obligatorio: boolean | null;
  notas?: string[];
}

interface FormTableColumn {
  id: string;
  etiqueta: string;
  tipo: 'texto' | 'numero' | 'fecha' | 'hora' | 'seleccion';
  opciones?: string[];
}

type FormField = FormFieldBase & (
  | {
      tipo: 'texto' | 'textoLargo' | 'numero' | 'fecha' | 'hora' | 'seleccion' | 'casilla' | 'firma';
      opciones?: string[];
    }
  | { tipo: 'tabla'; campos: FormTableColumn[] }
);

interface FormSection {
  titulo: string;
  campos: FormField[];
}

interface FormSpec {
  id: string;
  titulo: string;
  codigoDocumento: string;
  version: string;
  encabezado: { etiqueta: string; valor: string }[];
  secciones: FormSection[];
}

const FormRenderer: React.FC<{ spec: FormSpec }> = ({ spec }) => {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (id: string, value: string) => {
    setFormData({ ...formData, [id]: value });
    setErrors({ ...errors, [id]: '' });
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    for (const section of spec.secciones) {
      for (const field of section.campos) {
        if (field.obligatorio && !formData[field.id]) {
          newErrors[field.id] = 'Este campo es obligatorio';
        }
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      alert('Formulario enviado correctamente');
    }
  };

  return (
    <div className="container">
      <h1>{spec.titulo}</h1>
      <div className="row">
        <div className="col-md-12">
          <div className="card">
            <div className="card-header">
              <h2>{spec.titulo}</h2>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                {spec.encabezado.map((item) => (
                  <div key={item.etiqueta} className="form-group">
                    <label>{item.etiqueta}</label>
                    <p>{item.valor}</p>
                  </div>
                ))}
                {spec.secciones.map((section, sectionIndex) => (
                  <div key={sectionIndex} className="form-section">
                    <h3>{section.titulo}</h3>
                    {section.campos.map((field) => (
                      <div key={field.id} className="form-group">
                        <label>
                          {field.etiqueta}
                          {field.obligatorio && <span className="required">*</span>}
                        </label>
                        {field.tipo === 'texto' && (
                          <input
                            type="text"
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          />
                        )}
                        {field.tipo === 'textoLargo' && (
                          <textarea
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          />
                        )}
                        {field.tipo === 'numero' && (
                          <input
                            type="number"
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          />
                        )}
                        {field.tipo === 'fecha' && (
                          <input
                            type="date"
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          />
                        )}
                        {field.tipo === 'hora' && (
                          <input
                            type="time"
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          />
                        )}
                        {field.tipo === 'seleccion' && (
                          <select
                            id={field.id}
                            value={formData[field.id] || ''}
                            onChange={(e) => handleChange(field.id, e.target.value)}
                            className={errors[field.id] ? 'form-control is-invalid' : 'form-control'}
                          >
                            <option value="">Seleccionar</option>
                            {field.opciones?.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </select>
                        )}
                        {field.tipo === 'casilla' && (
                          <div className="form-check">
                            <input
                              type="checkbox"
                              id={field.id}
                              checked={formData[field.id] === 'true'}
                              onChange={(e) => handleChange(field.id, e.target.checked ? 'true' : 'false')}
                              className="form-check-input"
                            />
                            <label className="form-check-label" htmlFor={field.id}>{field.etiqueta}</label>
                          </div>
                        )}
                        {field.tipo === 'firma' && (
                          <div className="form-group">
                            <label>Firma</label>
                            <div className="signature-pad">
                              <p>Recuadro visual para firma</p>
                            </div>
                          </div>
                        )}
                        {field.tipo === 'tabla' && (
                          <div className="table-responsive">
                            <table className="table">
                              <thead>
                                <tr>
                                  {field.campos.map((col) => (
                                    <th key={col.id}>{col.etiqueta}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {[...Array(5)].map((_, rowIndex) => (
                                  <tr key={rowIndex}>
                                    {field.campos.map((col) => (
                                      <td key={col.id}>
                                        {col.tipo === 'texto' && <input type="text" className="form-control" />}
                                        {col.tipo === 'numero' && <input type="number" className="form-control" />}
                                        {col.tipo === 'fecha' && <input type="date" className="form-control" />}
                                        {col.tipo === 'hora' && <input type="time" className="form-control" />}
                                        {col.tipo === 'seleccion' && (
                                          <select className="form-control">
                                            <option value="">Seleccionar</option>
                                            {col.opciones?.map((option) => (
                                              <option key={option} value={option}>{option}</option>
                                            ))}
                                          </select>
                                        )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {errors[field.id] && <div className="text-danger">{errors[field.id]}</div>}
                      </div>
                    ))}
                  </div>
                ))}
                <button type="submit" className="btn btn-primary">Enviar</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FormRenderer;