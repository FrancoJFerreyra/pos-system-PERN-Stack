import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import ButtonBackView from "@/shared/components/button/ButtonBackView";
import Card from "@/shared/components/card/Card";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import UserCreate from "../components/UserCreate";
import UserUpdate from "../components/UserUpdate";

const UserItemPage = () => {
  const { id } = useParams();
  const { t } = useTranslation("users");

  return (
    <Container>
      <div>
        <ButtonBackView />
      </div>
      <div className="flex-1 flex items-center">
        <Container size="4xl" className="mx-auto">
          <Card padding="lg">
            <div className="flex flex-col gap-8">
              <PageTitle
                title={id ? t("page.editTitle") : t("page.createTitle")}
              />
              {id ? <UserUpdate id={id} /> : <UserCreate />}
            </div>
          </Card>
        </Container>
      </div>
    </Container>
  );
};

export default UserItemPage;
