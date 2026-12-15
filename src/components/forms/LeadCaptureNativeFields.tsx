import { useEffect, useRef, useState, type Dispatch, type SetStateAction, type RefObject, type ChangeEvent } from "react";
import { Camera,Loader2,RefreshCw,X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LabeledSwitch } from "@/components/ui/labeled-switch";
import { CepLookup } from "@/components/CepLookup";
import { cpfCnpjMask,phoneMask,cepMask } from "@/utils/masks";
import type { LeadCaptureFieldKey as FieldKey, LeadCaptureFieldConfig } from "@/hooks/useLeadCaptureForms";
import { LEAD_CAPTURE_FIELDS } from "@/hooks/useLeadCaptureForms";
interface Props {
 enabledFields:FieldKey[]; visibleIds?:string[]; isRequired:(key:FieldKey)=>boolean; FIELD_LABELS:Record<FieldKey,string>;ui:Record<string,string>;customerType:'pf'|'pj';setCustomerType:(v:'pf'|'pj')=>void; values:Partial<Record<FieldKey,string>>;setValue:(k:FieldKey,v:string)=>void;setValues:Dispatch<SetStateAction<Partial<Record<FieldKey,string>>>>;
 photoInputRef:RefObject<HTMLInputElement>;handlePhotoChange:(e:ChangeEvent<HTMLInputElement>)=>void;photoPreview:string;photoUploading:boolean;photoError:string|null;handleRemovePhoto:()=>void;maskFor:(k:FieldKey,v:string)=>string;disabled?:boolean;
}
export function LeadCaptureNativeFields({enabledFields,visibleIds,isRequired,FIELD_LABELS,ui,customerType,setCustomerType,values,setValue,setValues,photoInputRef,handlePhotoChange,photoPreview,photoUploading,photoError,handleRemovePhoto,maskFor,disabled}:Props){
 return <fieldset disabled={disabled} className="space-y-7">{enabledFields.map((k) => {
              const req = isRequired(k);
              const labelNode = (
                <Label htmlFor={`lcf-${k}`}>
                  {FIELD_LABELS[k]}
                  {req ? <span className="ml-0.5 text-destructive">*</span> : (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">{ui.optional}</span>
                  )}
                </Label>
              );

              if (k === 'customer_type') {
                return (
                  <div key={k} hidden={!!visibleIds&&!visibleIds.includes(k)} data-native-field={k} className="space-y-1.5">
                    <Label>{FIELD_LABELS[k]}</Label>
                    <div>
                      <LabeledSwitch
                        value={customerType}
                        onChange={(v) => setCustomerType(v)}
                        off={{ value: 'pf', label: ui.pf }}
                        on={{ value: 'pj', label: ui.pj }}
                        aria-label={FIELD_LABELS[k]}
                      />
                    </div>
                  </div>
                );
              }

              if (k === 'zip_code') {
                return (
                  <div key={k} hidden={!!visibleIds&&!visibleIds.includes(k)} data-native-field={k} className="space-y-1.5">
                    {labelNode}
                    <CepLookup
                      value={values.zip_code ?? ''}
                      onChange={(v) => setValue('zip_code', v)}
                      onAddressFound={(addr) => {
                        setValues((prev) => ({
                          ...prev,
                          address: addr.logradouro || prev.address,
                          neighborhood: addr.bairro || prev.neighborhood,
                          city: addr.cidade || prev.city,
                          state: addr.estado || prev.state,
                        }));
                      }}
                    />
                  </div>
                );
              }

              if (k === 'notes') {
                return (
                  <div key={k} hidden={!!visibleIds&&!visibleIds.includes(k)} data-native-field={k} className="space-y-1.5">
                    {labelNode}
                    <Textarea
                      id={`lcf-${k}`}
                      value={values.notes ?? ''}
                      onChange={(e) => setValue('notes', e.target.value)}
                      rows={3}
                    />
                  </div>
                );
              }

              if (k === 'photo_url') {
                return (
                  <div key={k} hidden={!!visibleIds&&!visibleIds.includes(k)} data-native-field={k} className="space-y-1.5">
                    {labelNode}
                    <input
                      id={`lcf-${k}`}
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />
                    {photoPreview ? (
                      <div className="relative overflow-hidden rounded-xl border">
                        <img src={photoPreview} alt="" className="h-48 w-full object-cover" />
                        {photoUploading ? (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-white">
                            <Loader2 className="h-6 w-6 animate-spin" />
                            <span className="text-xs">{ui.photoUploading}</span>
                          </div>
                        ) : (
                          <div className="absolute right-2 top-2 flex gap-1.5">
                            <Button
                              type="button"
                              size="icon"
                              variant="secondary"
                              className="h-8 w-8"
                              onClick={() => photoInputRef.current?.click()}
                              aria-label={ui.photoChange}
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="h-8 w-8"
                              onClick={handleRemovePhoto}
                              aria-label={ui.photoRemove}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full gap-2"
                        onClick={() => photoInputRef.current?.click()}
                      >
                        <Camera className="h-4 w-4" />
                        {ui.photoPick}
                      </Button>
                    )}
                    {photoError ? <p className="text-xs text-destructive">{photoError}</p> : null}
                  </div>
                );
              }

              const inputMode =
                k === 'document' || k === 'phone' || k === 'celular' ? 'numeric' : undefined;
              const type = k === 'email' ? 'email' : 'text';

              return (
                <div key={k} hidden={!!visibleIds&&!visibleIds.includes(k)} data-native-field={k} className="space-y-1.5">
                  {labelNode}
                  <Input
                    id={`lcf-${k}`}
                    type={type}
                    inputMode={inputMode}
                    value={values[k] ?? ''}
                    onChange={(e) => setValue(k, maskFor(k, e.target.value))}
                    required={req}
                  />
                </div>
              );
            })}</fieldset>;
}
export function LeadCaptureNativePreview({config,labels,ui,answers,onChange,visibleIds,generic}: {config:LeadCaptureFieldConfig;labels:Record<FieldKey,string>;ui:Record<string,string>;answers:Record<string,unknown>;onChange:(v:Record<string,unknown>)=>void;visibleIds?:string[];generic:boolean}) {
 const photoInputRef=useRef<HTMLInputElement>(null);const [photo,setPhoto]=useState("");useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo);},[photo]);
 const values=answers as Partial<Record<FieldKey,string>>;
 const setValue=(key:FieldKey,value:string)=>onChange({...answers,[key]:value});
 const maskFor=(key:FieldKey,value:string)=>key==="document"?cpfCnpjMask(value):key==="phone"||key==="celular"?phoneMask(value):key==="zip_code"?cepMask(value):value;
 return <LeadCaptureNativeFields enabledFields={LEAD_CAPTURE_FIELDS.filter(k=>config[k]?.enabled)} visibleIds={visibleIds} isRequired={k=>!generic&&!!config[k]?.required} FIELD_LABELS={labels} ui={ui} customerType={values.customer_type==="pj"?"pj":"pf"} setCustomerType={v=>setValue("customer_type",v)} values={values} setValue={setValue} setValues={next=>onChange(typeof next==="function"?next(values):next)} photoInputRef={photoInputRef} handlePhotoChange={e=>{const file=e.target.files?.[0];if(file){setPhoto(URL.createObjectURL(file));setValue("photo_url",file.name);}}} photoPreview={photo} photoUploading={false} photoError={null} handleRemovePhoto={()=>{setPhoto("");setValue("photo_url","");}} maskFor={maskFor}/>;
}
